use std::collections::HashMap;
use std::net::{IpAddr, SocketAddr};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::Emitter;
use futures_util::{SinkExt, StreamExt};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{broadcast, oneshot};
use tokio_tungstenite::{
    accept_hdr_async,
    tungstenite::{
        handshake::server::{ErrorResponse, Request, Response},
        protocol::{frame::coding::CloseCode, CloseFrame},
        Message,
    },
};
use rand::Rng;

const MAX_PEERS: usize = 25;
const MAX_FAILED_TOKEN_ATTEMPTS: u32 = 5;
const RATE_LIMIT_WINDOW_SECS: u64 = 60;

/// Represents a single active pairing session on the host.
#[derive(Debug, Clone)]
pub struct SyncSession {
    pub port: u16,
    pub token: String,
    pub host_secret: String,    // Loopback-only host auth secret — NEVER shared with guests
    pub code: String,           // 6-digit reference code
    pub note_id: String,
    pub note_title: String,
    pub latest_html: String,    // Sanitized HTML snapshot for same-origin LAN browser follow
    pub peers: Vec<PeerInfo>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct PeerInfo {
    pub addr: String,
    pub device_name: String,
    pub mode: PeerMode,         // "editor" | "follower"
    pub approved: bool,
}

#[derive(Debug, Clone, Copy, serde::Serialize, serde::Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum PeerMode {
    Editor,
    Follower,
}

/// Pending connection waiting for host approval.
#[derive(Debug, Clone, serde::Serialize)]
pub struct PendingPeer {
    pub addr: String,
    pub device_name: String,
    pub mode: PeerMode,
}

/// Broadcast payload tagged with sender address so peers never receive echoes of their own frames.
#[derive(Debug, Clone)]
pub struct RelayFrame {
    pub sender_addr: String,
    pub data: Vec<u8>,
}

/// State shared between the sync server and Tauri command handlers.
pub struct SyncState {
    pub session: Option<SyncSession>,
    pub pending: Vec<PendingPeer>,
    /// Broadcast channel for approved Yjs update bytes.
    pub tx: Option<broadcast::Sender<RelayFrame>>,
    /// Shutdown signal sender.
    pub shutdown_tx: Option<oneshot::Sender<()>>,
    /// Per-peer kick signal channels so host can disconnect a single peer cleanly.
    pub peer_kicks: HashMap<String, oneshot::Sender<()>>,
    /// Failed authentication tracker per remote IP for rate limiting.
    pub failed_attempts: HashMap<IpAddr, (u32, Instant)>,
}

impl Default for SyncState {
    fn default() -> Self {
        Self {
            session: None,
            pending: Vec::new(),
            tx: None,
            shutdown_tx: None,
            peer_kicks: HashMap::new(),
            failed_attempts: HashMap::new(),
        }
    }
}

pub type SharedSyncState = Arc<Mutex<SyncState>>;

/// Discover the primary local-network IPv4 address of this machine.
/// Probes private LAN / mobile-hotspot routes FIRST so air-gapped networks without internet
/// still return the real LAN IP instead of falling back to 127.0.0.1.
pub fn get_local_ip() -> Option<String> {
    const PROBE_TARGETS: [&str; 7] = [
        "192.168.1.1:80",   // Standard home / church Wi-Fi router
        "192.168.0.1:80",   // Alternate home / church subnet
        "192.168.43.1:80",  // Android mobile hotspot
        "172.20.10.1:80",   // iPhone / iPad personal hotspot
        "10.0.0.1:80",      // Institutional / church campus LAN
        "172.16.0.1:80",    // Private RFC1918 class B LAN
        "8.8.8.8:80",       // Fallback default route (no packet sent)
    ];

    for target in PROBE_TARGETS {
        if let Ok(socket) = std::net::UdpSocket::bind("0.0.0.0:0") {
            if socket.connect(target).is_ok() {
                if let Ok(addr) = socket.local_addr() {
                    let ip = addr.ip();
                    let s = ip.to_string();
                    if !ip.is_loopback() && !ip.is_unspecified() && !s.starts_with("169.254.") {
                        return Some(s);
                    }
                }
            }
        }
    }
    None
}

/// Generate a cryptographically random 6-digit pairing code like "839-204".
fn generate_code() -> String {
    let mut rng = rand::thread_rng();
    let n: u32 = rng.gen_range(100_000..999_999);
    format!("{}-{}", &n.to_string()[..3], &n.to_string()[3..])
}

/// Generate a 32-character secure alphanumeric token/secret.
fn generate_token() -> String {
    let rng = rand::thread_rng();
    rng.sample_iter(&rand::distributions::Alphanumeric)
        .take(32)
        .map(char::from)
        .collect()
}

/// Constant-time string equality to prevent timing side-channels on token checks.
fn constant_time_eq(a: &str, b: &str) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (x, y) in a.bytes().zip(b.bytes()) {
        diff |= x ^ y;
    }
    diff == 0
}

/// Start the embedded local dual HTTP + WebSocket sync server.
///
/// Returns (port, token, host_secret, code).
pub async fn start_server(
    state: SharedSyncState,
    note_id: String,
    note_title: String,
    initial_html: String,
    app_handle: tauri::AppHandle,
) -> Result<(u16, String, String, String), String> {
    // If already running for the SAME note, return existing session info.
    // If hosting a DIFFERENT note, cleanly stop the old session first to prevent wrong-note leaks!
    {
        let s = state.lock().unwrap();
        if let Some(session) = &s.session {
            if session.note_id == note_id {
                return Ok((
                    session.port,
                    session.token.clone(),
                    session.host_secret.clone(),
                    session.code.clone(),
                ));
            }
        }
    }
    stop_server(&state);

    let code = generate_code();
    let token = generate_token();
    let host_secret = generate_token();
    let (tx, _rx) = broadcast::channel::<RelayFrame>(512);
    let (shutdown_tx, shutdown_rx) = oneshot::channel::<()>();

    // Bind to preferred port 48921 (falls back to 48922..48940 if busy)
    let listener = bind_port(48921).await?;
    let port = listener
        .local_addr()
        .map_err(|e| e.to_string())?
        .port();

    {
        let mut s = state.lock().unwrap();
        s.session = Some(SyncSession {
            port,
            token: token.clone(),
            host_secret: host_secret.clone(),
            code: code.clone(),
            note_id,
            note_title,
            latest_html: initial_html,
            peers: Vec::new(),
        });
        s.pending = Vec::new();
        s.peer_kicks.clear();
        s.failed_attempts.clear();
        s.tx = Some(tx.clone());
        s.shutdown_tx = Some(shutdown_tx);
    }

    let state_clone = state.clone();
    let token_clone = token.clone();
    let host_secret_clone = host_secret.clone();
    let app_handle_clone = app_handle.clone();

    tokio::spawn(async move {
        run_server(
            listener,
            state_clone,
            token_clone,
            host_secret_clone,
            tx,
            shutdown_rx,
            app_handle_clone,
        )
        .await;
    });

    Ok((port, token, host_secret, code))
}

/// Bind to the preferred port with automatic fallback.
async fn bind_port(preferred: u16) -> Result<TcpListener, String> {
    for port in preferred..preferred + 20 {
        let addr = format!("0.0.0.0:{}", port);
        if let Ok(listener) = TcpListener::bind(&addr).await {
            log::info!("[SyncServer] Listening on port {}", port);
            return Ok(listener);
        }
    }
    Err(format!(
        "Could not bind any port in range {}–{}",
        preferred,
        preferred + 20
    ))
}

/// Main server accept loop (supports both WebSocket CRDT sync & same-origin HTTP Live Reader).
async fn run_server(
    listener: TcpListener,
    state: SharedSyncState,
    expected_token: String,
    expected_host_secret: String,
    tx: broadcast::Sender<RelayFrame>,
    mut shutdown_rx: oneshot::Receiver<()>,
    app_handle: tauri::AppHandle,
) {
    loop {
        tokio::select! {
            result = listener.accept() => {
                match result {
                    Ok((stream, addr)) => {
                        let state_c = state.clone();
                        let token_c = expected_token.clone();
                        let host_secret_c = expected_host_secret.clone();
                        let tx_c = tx.clone();
                        let app_c = app_handle.clone();
                        tokio::spawn(async move {
                            dispatch_connection(stream, addr, state_c, token_c, host_secret_c, tx_c, app_c).await;
                        });
                    }
                    Err(e) => {
                        log::error!("[SyncServer] Accept error: {}", e);
                        break;
                    }
                }
            }
            _ = &mut shutdown_rx => {
                log::info!("[SyncServer] Received shutdown signal. Stopping.");
                break;
            }
        }
    }
}

/// Peek initial HTTP request bytes to route WebSocket upgrades vs. plain HTTP LAN Reader requests.
async fn dispatch_connection(
    stream: TcpStream,
    addr: SocketAddr,
    state: SharedSyncState,
    expected_token: String,
    expected_host_secret: String,
    tx: broadcast::Sender<RelayFrame>,
    app_handle: tauri::AppHandle,
) {
    let mut peek_buf = [0u8; 2048];
    let n = match tokio::time::timeout(Duration::from_secs(5), stream.peek(&mut peek_buf)).await {
        Ok(Ok(n)) if n > 0 => n,
        _ => return,
    };

    let head = String::from_utf8_lossy(&peek_buf[..n]);
    let head_lower = head.to_ascii_lowercase();
    let is_ws_upgrade = head_lower.contains("upgrade: websocket")
        || head_lower.contains("sec-websocket-key:");

    if is_ws_upgrade {
        handle_ws_connection(
            stream,
            addr,
            state,
            expected_token,
            expected_host_secret,
            tx,
            app_handle,
        )
        .await;
    } else {
        handle_http_reader(stream, addr, state, expected_token).await;
    }
}

/// Serves a self-contained, zero-third-party LAN Live Reader web page directly from the host's laptop.
/// Solves HTTPS Mixed Content for iPad/iPhone/browser guests without any cloud or app install required.
async fn handle_http_reader(
    mut stream: TcpStream,
    addr: SocketAddr,
    state: SharedSyncState,
    expected_token: String,
) {
    let mut req_buf = [0u8; 4096];
    let n = match tokio::time::timeout(Duration::from_secs(5), stream.read(&mut req_buf)).await {
        Ok(Ok(n)) if n > 0 => n,
        _ => return,
    };
    let req = String::from_utf8_lossy(&req_buf[..n]);
    let first_line = req.lines().next().unwrap_or("");
    let path_and_query = first_line.split_whitespace().nth(1).unwrap_or("/");

    // Extract ?token= if provided on /api/snapshot
    let mut path_parts = path_and_query.splitn(2, '?');
    let req_path = path_parts.next().unwrap_or("/");
    let query = path_parts.next().unwrap_or("");

    let mut token_param = String::new();
    for pair in query.split('&') {
        let mut kv = pair.splitn(2, '=');
        if kv.next() == Some("token") {
            token_param = kv.next().unwrap_or("").to_string();
        }
    }

    if req_path == "/api/snapshot" {
        if is_rate_limited(&state, addr.ip()) {
            let _ = write_http_response(&mut stream, "429 Too Many Requests", "application/json", "{\"error\":\"rate_limited\"}").await;
            return;
        }
        if !constant_time_eq(&token_param, &expected_token) {
            record_failed_attempt(&state, addr.ip());
            let _ = write_http_response(&mut stream, "401 Unauthorized", "application/json", "{\"error\":\"invalid_token\"}").await;
            return;
        }
        let body = {
            let s = state.lock().unwrap();
            if let Some(sess) = &s.session {
                serde_json::json!({
                    "title": sess.note_title,
                    "html": sess.latest_html,
                    "code": sess.code,
                })
                .to_string()
            } else {
                "{\"error\":\"session_ended\"}".to_string()
            }
        };
        let _ = write_http_response(&mut stream, "200 OK", "application/json; charset=utf-8", &body).await;
        return;
    }

    // Serve the built-in self-contained LAN Live Reader HTML page (reads #token=... strictly client-side)
    let html = build_lan_reader_html();
    let _ = write_http_response(&mut stream, "200 OK", "text/html; charset=utf-8", html).await;
}

async fn write_http_response(
    stream: &mut TcpStream,
    status: &str,
    content_type: &str,
    body: &str,
) -> std::io::Result<()> {
    let header = format!(
        "HTTP/1.1 {}\r\nContent-Type: {}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n",
        status,
        content_type,
        body.len()
    );
    stream.write_all(header.as_bytes()).await?;
    stream.write_all(body.as_bytes()).await?;
    stream.flush().await
}

/// Self-contained zero-external-dependency HTML reader for LAN browsers (iPad Safari, Phone Chrome, Laptop).
fn build_lan_reader_html() -> &'static str {
    r##"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Parchments — Live Local Reader</title>
<style>
  :root { color-scheme: light dark; --bg:#faf8f3; --fg:#1e1b18; --card:#ffffff; --muted:#6b6359; --border:#e6dfd1; --accent:#c8922a; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#141311; --fg:#f2eee6; --card:#1e1c19; --muted:#9e9588; --border:#2f2b25; --accent:#e2b04a; }
  }
  body { margin:0; font-family: Georgia, "Times New Roman", serif; background:var(--bg); color:var(--fg); line-height:1.75; }
  header { position:sticky; top:0; background:var(--card); border-bottom:1px solid var(--border); padding:12px 18px; display:flex; align-items:center; justify-content:space-between; gap:12px; font-family: system-ui, -apple-system, sans-serif; z-index:10; }
  .brand { display:flex; align-items:center; gap:8px; font-weight:800; font-size:14px; }
  .dot { width:9px; height:9px; border-radius:50%; background:#22c55e; display:inline-block; }
  .dot.err { background:#ef4444; }
  .actions { display:flex; gap:8px; }
  button { font-family: system-ui, sans-serif; font-size:12px; font-weight:700; padding:7px 12px; border-radius:9px; border:1px solid var(--border); background:var(--bg); color:var(--fg); cursor:pointer; }
  button.primary { background:var(--accent); color:#121212; border-color:transparent; }
  main { max-width:740px; margin:24px auto 64px; padding:24px 28px; background:var(--card); border:1px solid var(--border); border-radius:16px; box-shadow:0 8px 30px rgba(0,0,0,0.06); }
  h1 { margin:0 0 8px; font-size:28px; line-height:1.25; }
  .meta { font-family: system-ui, sans-serif; font-size:12px; color:var(--muted); margin-bottom:22px; }
  #content blockquote { border-left:3px solid var(--accent); margin:14px 0; padding:4px 14px; color:var(--muted); font-style:italic; }
  #content img { max-width:100%; height:auto; border-radius:10px; }
  @media (max-width:640px) { main { margin:12px; padding:18px; } }
</style>
</head>
<body>
<header>
  <div class="brand"><span id="dot" class="dot"></span><span id="status">Live Local Wi-Fi Reader</span></div>
  <div class="actions">
    <button onclick="copyText()">Copy Text</button>
    <button class="primary" onclick="downloadHtml()">Save Copy</button>
  </div>
</header>
<main>
  <h1 id="title">Connecting to host…</h1>
  <div class="meta">100% Local Wi-Fi · Zero Cloud · Read-Only Presentation View</div>
  <article id="content"></article>
</main>
<script>
(function(){
  var params = new URLSearchParams(location.hash.replace(/^#/, ''));
  var token = params.get('token') || new URLSearchParams(location.search).get('token') || '';
  var lastHtml = '';
  var lastTitle = 'Shared Note';
  function sanitize(html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = html || '';
    tpl.content.querySelectorAll('script,iframe,object,embed,style').forEach(function(n){ n.remove(); });
    tpl.content.querySelectorAll('*').forEach(function(el){
      Array.from(el.attributes).forEach(function(a){
        if (/^on/i.test(a.name) || (a.name === 'href' && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
      });
    });
    return tpl.innerHTML;
  }
  async function poll() {
    if (!token) {
      document.getElementById('status').textContent = 'Missing session token';
      document.getElementById('dot').className = 'dot err';
      document.getElementById('title').textContent = 'Invalid Reader Link';
      document.getElementById('content').textContent = 'Please re-scan the QR code shown on the host computer.';
      return;
    }
    try {
      var res = await fetch('/api/snapshot?token=' + encodeURIComponent(token), { cache: 'no-store' });
      if (!res.ok) throw new Error('Session closed or unauthorized (' + res.status + ')');
      var data = await res.json();
      if (data.error) throw new Error(data.error);
      lastTitle = data.title || 'Shared Note';
      document.getElementById('title').textContent = lastTitle;
      document.title = lastTitle + ' — Parchments';
      if (data.html !== lastHtml) {
        lastHtml = data.html || '';
        document.getElementById('content').innerHTML = sanitize(lastHtml) || '<p style="opacity:.6">Waiting for note content…</p>';
      }
      document.getElementById('status').textContent = 'Following Live · Local Wi-Fi';
      document.getElementById('dot').className = 'dot';
    } catch (e) {
      document.getElementById('status').textContent = 'Host session ended or disconnected';
      document.getElementById('dot').className = 'dot err';
    }
  }
  window.copyText = function() {
    var txt = lastTitle + '\n\n' + (document.getElementById('content').innerText || '');
    navigator.clipboard && navigator.clipboard.writeText(txt);
    alert('Copied note text to clipboard!');
  };
  window.downloadHtml = function() {
    var blob = new Blob([lastTitle + '\n\n' + (document.getElementById('content').innerText || '')], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (lastTitle.replace(/[^\w\- ]+/g, '') || 'parchments-note') + '.txt';
    a.click();
  };
  poll();
  setInterval(poll, 2000);
})();
</script>
</body>
</html>"##
}

fn is_rate_limited(state: &SharedSyncState, ip: IpAddr) -> bool {
    let mut s = state.lock().unwrap();
    if let Some((count, since)) = s.failed_attempts.get(&ip).cloned() {
        if since.elapsed().as_secs() > RATE_LIMIT_WINDOW_SECS {
            s.failed_attempts.remove(&ip);
            return false;
        }
        return count >= MAX_FAILED_TOKEN_ATTEMPTS;
    }
    false
}

fn record_failed_attempt(state: &SharedSyncState, ip: IpAddr) {
    let mut s = state.lock().unwrap();
    let entry = s.failed_attempts.entry(ip).or_insert((0, Instant::now()));
    if entry.1.elapsed().as_secs() > RATE_LIMIT_WINDOW_SECS {
        *entry = (1, Instant::now());
    } else {
        entry.0 += 1;
    }
}

/// Validates Origin header for loopback WebSocket upgrades to prevent cross-site localhost probing.
fn is_allowed_loopback_origin(origin: Option<&str>) -> bool {
    match origin {
        None => true,
        Some(o) => {
            let low = o.to_ascii_lowercase();
            low == "tauri://localhost"
                || low == "http://tauri.localhost"
                || low == "https://tauri.localhost"
                || low.starts_with("http://localhost:")
                || low == "http://localhost"
                || low.starts_with("http://127.0.0.1:")
                || low == "http://127.0.0.1"
        }
    }
}

/// Decides whether a Yjs binary WebSocket frame is permitted from a read-only Presentation Follower.
/// Yjs y-websocket wire framing:
/// - Byte 0 == 0 (messageSync):
///     - Byte 1 == 0 (SyncStep1: state vector request) -> ALLOWED so follower hydrates full doc!
///     - Byte 1 == 1 (SyncStep2: state diff write)     -> BLOCKED
///     - Byte 1 == 2 (Update: live document mutation)  -> BLOCKED
/// - Byte 0 == 3 (messageQueryAwareness)               -> ALLOWED
/// - All other binary payloads                         -> BLOCKED
fn is_allowed_follower_frame(data: &[u8]) -> bool {
    if data.is_empty() {
        return false;
    }
    match data[0] {
        0 => data.len() >= 2 && data[1] == 0, // SyncStep1 ONLY
        3 => true,                             // QueryAwareness
        _ => false,
    }
}

/// Handshake message sent by client when first connecting.
#[derive(Debug, serde::Deserialize)]
struct HandshakeMsg {
    token: String,
    device_name: String,
    mode: PeerMode,
    #[serde(default)]
    host_secret: String,
}

async fn handle_ws_connection(
    stream: TcpStream,
    addr: SocketAddr,
    state: SharedSyncState,
    expected_token: String,
    expected_host_secret: String,
    tx: broadcast::Sender<RelayFrame>,
    app_handle: tauri::AppHandle,
) {
    // Reject rate-limited remote IPs immediately before handshake work
    if !addr.ip().is_loopback() && is_rate_limited(&state, addr.ip()) {
        log::warn!("[SyncServer] Rate-limited IP {} rejected", addr);
        return;
    }

    let query_capture = Arc::new(Mutex::new(None::<String>));
    let q_clone = query_capture.clone();
    let is_loopback = addr.ip().is_loopback();

    let ws_stream = match accept_hdr_async(stream, move |req: &Request, resp: Response| {
        if is_loopback {
            let origin = req.headers().get("origin").and_then(|v| v.to_str().ok());
            if !is_allowed_loopback_origin(origin) {
                log::warn!("[SyncServer] Blocked untrusted loopback Origin: {:?}", origin);
                let mut err_resp = ErrorResponse::new(Some("Forbidden origin".to_string()));
                *err_resp.status_mut() = tokio_tungstenite::tungstenite::http::StatusCode::FORBIDDEN;
                return Err(err_resp);
            }
        }
        if let Some(q) = req.uri().query() {
            *q_clone.lock().unwrap() = Some(q.to_string());
        }
        Ok(resp)
    })
    .await
    {
        Ok(ws) => ws,
        Err(e) => {
            log::warn!("[SyncServer] WebSocket handshake failed {}: {}", addr, e);
            return;
        }
    };

    let (mut ws_sender, mut ws_receiver) = ws_stream.split();

    // Parse handshake query params (or fallback to first JSON text message)
    let captured_query = query_capture.lock().unwrap().clone();
    let mut token_from_query = String::new();
    let mut host_secret_from_query = String::new();
    let mut device_name_from_query = "Remote Device".to_string();
    let mut mode_from_query = PeerMode::Follower;
    let mut has_query_handshake = false;

    if let Some(q) = captured_query {
        for param in q.split('&') {
            let mut kv = param.splitn(2, '=');
            let k = kv.next().unwrap_or("");
            let v = kv.next().unwrap_or("");
            let val = url_decode_basic(v);
            match k {
                "token" => {
                    let clean_token = val.split('/').next().unwrap_or(&val).to_string();
                    token_from_query = clean_token;
                    has_query_handshake = true;
                }
                "host_secret" => {
                    let clean_secret = val.split('/').next().unwrap_or(&val).to_string();
                    host_secret_from_query = clean_secret;
                }
                "device_name" => {
                    if !val.trim().is_empty() {
                        device_name_from_query = val.chars().take(64).collect();
                    }
                }
                "mode" => {
                    if val.to_lowercase() == "editor" {
                        mode_from_query = PeerMode::Editor;
                    }
                }
                _ => {}
            }
        }
    }

    let handshake = if has_query_handshake {
        HandshakeMsg {
            token: token_from_query,
            device_name: device_name_from_query,
            mode: mode_from_query,
            host_secret: host_secret_from_query,
        }
    } else {
        match tokio::time::timeout(Duration::from_secs(10), ws_receiver.next()).await {
            Ok(Some(Ok(Message::Text(text)))) => match serde_json::from_str::<HandshakeMsg>(&text) {
                Ok(h) => h,
                Err(_) => {
                    let _ = send_close(&mut ws_sender, 4400, "bad_handshake").await;
                    return;
                }
            },
            _ => {
                let _ = send_close(&mut ws_sender, 4400, "no_handshake").await;
                return;
            }
        }
    };

    // --- Constant-time token verification ---
    if !constant_time_eq(&handshake.token, &expected_token) {
        if !is_loopback {
            record_failed_attempt(&state, addr.ip());
        }
        log::warn!("[SyncServer] Invalid token from {}", addr);
        let _ = ws_sender.send(Message::Text("{\"error\":\"invalid_token\"}".into())).await;
        let _ = send_close(&mut ws_sender, 4401, "invalid_token").await;
        return;
    }

    // --- Strict Host Authentication ---
    // SECURITY FIX: NEVER trust `?role=host` from remote peers!
    // Host auto-approval requires BOTH loopback address AND matching loopback-only host_secret.
    let is_host_conn = is_loopback
        && !expected_host_secret.is_empty()
        && constant_time_eq(&handshake.host_secret, &expected_host_secret);

    // Enforce max peer limit for non-host connections
    if !is_host_conn {
        let peer_count = {
            let s = state.lock().unwrap();
            s.session.as_ref().map(|sess| sess.peers.len()).unwrap_or(0) + s.pending.len()
        };
        if peer_count >= MAX_PEERS {
            let _ = ws_sender.send(Message::Text("{\"error\":\"room_full\"}".into())).await;
            let _ = send_close(&mut ws_sender, 4429, "room_full").await;
            return;
        }
    }

    let approved = if is_host_conn {
        log::info!("[SyncServer] Verified loopback host connection from {}.", addr);
        true
    } else {
        {
            let mut s = state.lock().unwrap();
            s.pending.push(PendingPeer {
                addr: addr.to_string(),
                device_name: handshake.device_name.clone(),
                mode: handshake.mode,
            });
        }

        let _ = app_handle.emit("sync:peer-requesting", serde_json::json!({
            "addr": addr.to_string(),
            "device_name": &handshake.device_name,
            "mode": &handshake.mode,
        }));

        // Wait for host approval or 60-second timeout
        tokio::time::timeout(
            Duration::from_secs(60),
            wait_for_approval(state.clone(), addr.to_string()),
        )
        .await
        .unwrap_or(false)
    };

    if !approved {
        {
            let mut s = state.lock().unwrap();
            s.pending.retain(|p| p.addr != addr.to_string());
        }
        let _ = ws_sender.send(Message::Text("{\"error\":\"denied\"}".into())).await;
        let _ = send_close(&mut ws_sender, 4403, "denied").await;
        log::info!("[SyncServer] Connection from {} denied or timed out (sent 4403).", addr);
        return;
    }

    // Register per-peer kick channel for non-host peers
    let mut kick_rx_opt: Option<oneshot::Receiver<()>> = None;
    let note_title = {
        let mut s = state.lock().unwrap();
        if !is_host_conn {
            let (ktx, krx) = oneshot::channel::<()>();
            s.peer_kicks.insert(addr.to_string(), ktx);
            kick_rx_opt = Some(krx);
        }
        s.session
            .as_ref()
            .map(|sess| sess.note_title.clone())
            .unwrap_or_else(|| "Shared Note".to_string())
    };

    // Send explicit JSON approval confirmation to client (so Guest UI never shows fake green before approval!)
    let ack = serde_json::json!({
        "status": "approved",
        "note_title": note_title,
        "mode": handshake.mode,
    })
    .to_string();
    let _ = ws_sender.send(Message::Text(ack)).await;

    if !is_host_conn {
        let _ = app_handle.emit("sync:peer-connected", serde_json::json!({
            "addr": addr.to_string(),
            "device_name": &handshake.device_name,
            "mode": &handshake.mode,
        }));
    }

    log::info!("[SyncServer] Peer {} ({:?}) approved and connected.", addr, handshake.mode);

    // --- Yjs relay loop ---
    let mut rx = tx.subscribe();
    let addr_str = addr.to_string();

    loop {
        tokio::select! {
            msg = ws_receiver.next() => {
                match msg {
                    Some(Ok(Message::Binary(data))) => {
                        if is_host_conn || handshake.mode == PeerMode::Editor {
                            let _ = tx.send(RelayFrame {
                                sender_addr: addr_str.clone(),
                                data,
                            });
                        } else if is_allowed_follower_frame(&data) {
                            // CRITICAL FIX: Allow SyncStep1 & QueryAwareness from read-only followers
                            // so the host sends back the full document state!
                            let _ = tx.send(RelayFrame {
                                sender_addr: addr_str.clone(),
                                data,
                            });
                        } else {
                            log::warn!("[SyncServer] Blocked write frame from read-only follower {}", addr);
                        }
                    }
                    Some(Ok(Message::Ping(payload))) => {
                        let _ = ws_sender.send(Message::Pong(payload)).await;
                    }
                    Some(Ok(Message::Close(_))) | None => {
                        log::info!("[SyncServer] Peer {} disconnected.", addr);
                        break;
                    }
                    _ => {}
                }
            }
            broadcast_msg = rx.recv() => {
                match broadcast_msg {
                    Ok(frame) => {
                        // Avoid echoing a peer's own bytes back to itself
                        if frame.sender_addr == addr_str {
                            continue;
                        }
                        if ws_sender.send(Message::Binary(frame.data)).await.is_err() {
                            break;
                        }
                    }
                    Err(broadcast::error::RecvError::Lagged(skipped)) => {
                        log::warn!("[SyncServer] Peer {} lagged by {} updates", addr, skipped);
                    }
                    Err(broadcast::error::RecvError::Closed) => {
                        break;
                    }
                }
            }
            _ = async {
                if let Some(ref mut krx) = kick_rx_opt {
                    let _ = krx.await;
                } else {
                    std::future::pending::<()>().await;
                }
            } => {
                log::info!("[SyncServer] Peer {} kicked by host (sending 4408).", addr);
                let _ = ws_sender.send(Message::Text("{\"error\":\"kicked\"}".into())).await;
                let _ = send_close(&mut ws_sender, 4408, "kicked").await;
                break;
            }
        }
    }

    // Cleanup peer state
    {
        let mut s = state.lock().unwrap();
        if let Some(session) = s.session.as_mut() {
            session.peers.retain(|p| p.addr != addr_str);
        }
        s.pending.retain(|p| p.addr != addr_str);
        s.peer_kicks.remove(&addr_str);
    }
    if !is_host_conn {
        let _ = app_handle.emit("sync:peer-disconnected", addr_str);
    }
}

async fn send_close<S>(ws_sender: &mut S, code: u16, reason: &'static str) -> Result<(), tokio_tungstenite::tungstenite::Error>
where
    S: SinkExt<Message, Error = tokio_tungstenite::tungstenite::Error> + Unpin,
{
    ws_sender
        .send(Message::Close(Some(CloseFrame {
            code: CloseCode::Library(code),
            reason: reason.into(),
        })))
        .await
}

fn url_decode_basic(s: &str) -> String {
    let bytes = s.replace('+', " ").into_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Polls state waiting for the host frontend to call `approve_connection` or `deny_connection`.
async fn wait_for_approval(state: SharedSyncState, addr: String) -> bool {
    loop {
        {
            let s = state.lock().unwrap();
            if let Some(session) = &s.session {
                if let Some(peer) = session.peers.iter().find(|p| p.addr == addr) {
                    return peer.approved;
                }
            }
            if !s.pending.iter().any(|p| p.addr == addr) {
                return false;
            }
        }
        tokio::time::sleep(Duration::from_millis(150)).await;
    }
}

/// Kick a single connected peer without ending the host session.
pub fn kick_peer(state: &SharedSyncState, addr: &str) -> bool {
    let mut s = state.lock().unwrap();
    if let Some(session) = s.session.as_mut() {
        session.peers.retain(|p| p.addr != addr);
    }
    s.pending.retain(|p| p.addr != addr);
    if let Some(ktx) = s.peer_kicks.remove(addr) {
        let _ = ktx.send(());
        return true;
    }
    false
}

/// Update the live HTML snapshot served to LAN browser readers.
pub fn update_snapshot(state: &SharedSyncState, title: String, html: String) {
    let mut s = state.lock().unwrap();
    if let Some(session) = s.session.as_mut() {
        session.note_title = title;
        session.latest_html = html;
    }
}

/// Stop the server cleanly and disconnect all peers.
pub fn stop_server(state: &SharedSyncState) {
    let mut s = state.lock().unwrap();
    for (_addr, ktx) in s.peer_kicks.drain() {
        let _ = ktx.send(());
    }
    if let Some(tx) = s.shutdown_tx.take() {
        let _ = tx.send(());
    }
    s.session = None;
    s.pending = Vec::new();
    s.tx = None;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn follower_allows_sync_step1_and_blocks_writes() {
        // SyncStep1 (0, 0, ...) MUST pass so Follower hydrates full document
        assert!(is_allowed_follower_frame(&[0, 0, 1, 0]));
        // QueryAwareness (3) allowed
        assert!(is_allowed_follower_frame(&[3]));
        // SyncStep2 (0, 1, ...) and Update (0, 2, ...) MUST be blocked
        assert!(!is_allowed_follower_frame(&[0, 1, 5, 6]));
        assert!(!is_allowed_follower_frame(&[0, 2, 9, 9]));
        // Awareness write (1, ...) and empty frames MUST be blocked
        assert!(!is_allowed_follower_frame(&[1, 0, 0]));
        assert!(!is_allowed_follower_frame(&[]));
    }

    #[test]
    fn loopback_origin_blocks_untrusted_web_sites() {
        assert!(is_allowed_loopback_origin(None));
        assert!(is_allowed_loopback_origin(Some("tauri://localhost")));
        assert!(is_allowed_loopback_origin(Some("http://tauri.localhost")));
        assert!(is_allowed_loopback_origin(Some("https://tauri.localhost")));
        assert!(is_allowed_loopback_origin(Some("http://127.0.0.1:4173")));
        assert!(is_allowed_loopback_origin(Some("http://localhost:5173")));
        assert!(!is_allowed_loopback_origin(Some("https://evil.example.com")));
        assert!(!is_allowed_loopback_origin(Some("http://192.168.1.99:8080")));
    }

    #[test]
    fn constant_time_eq_works() {
        assert!(constant_time_eq("abc123", "abc123"));
        assert!(!constant_time_eq("abc123", "abc124"));
        assert!(!constant_time_eq("abc123", "abc12"));
    }

    #[test]
    fn lan_reader_html_has_zero_third_party_urls() {
        let html = build_lan_reader_html();
        assert!(html.contains("/api/snapshot"));
        assert!(!html.contains("http://"));
        assert!(!html.contains("https://"));
        assert!(!html.contains("cdn."));
    }
}
