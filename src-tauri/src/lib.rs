mod sync_server;

use sync_server::{SharedSyncState, SyncState};
use std::sync::{Arc, Mutex};
use tauri::Manager;
use tauri_plugin_fs::FsExt;

// --------------------------------------------------------------------------
// Tauri commands — Local Sync Server
// --------------------------------------------------------------------------

#[tauri::command]
async fn start_sync_server(
    state: tauri::State<'_, SharedSyncState>,
    app_handle: tauri::AppHandle,
    note_id: String,
    note_title: String,
    initial_html: Option<String>,
) -> Result<serde_json::Value, String> {
    let (port, token, host_secret, code) = sync_server::start_server(
        state.inner().clone(),
        note_id,
        note_title,
        initial_html.unwrap_or_default(),
        app_handle,
    )
    .await?;

    let ip = sync_server::get_local_ip().unwrap_or_else(|| "127.0.0.1".to_string());

    Ok(serde_json::json!({
        "port": port,
        "token": token,
        "hostSecret": host_secret,
        "code": code,
        "ip": ip,
        "wsUrl": format!("ws://{}:{}?token={}", ip, port, token),
        "viewerUrl": format!("http://{}:{}/#token={}", ip, port, token)
    }))
}

#[tauri::command]
async fn kick_connection(
    state: tauri::State<'_, SharedSyncState>,
    addr: String,
) -> Result<bool, String> {
    Ok(sync_server::kick_peer(state.inner(), &addr))
}

#[tauri::command]
async fn update_sync_snapshot(
    state: tauri::State<'_, SharedSyncState>,
    title: String,
    html: String,
) -> Result<(), String> {
    sync_server::update_snapshot(state.inner(), title, html);
    Ok(())
}

#[tauri::command]
async fn stop_sync_server(state: tauri::State<'_, SharedSyncState>) -> Result<(), String> {
    sync_server::stop_server(state.inner());
    Ok(())
}

#[tauri::command]
fn get_local_ip() -> Option<String> {
    sync_server::get_local_ip()
}

#[tauri::command]
fn get_pending_connection_requests(
    state: tauri::State<'_, SharedSyncState>,
) -> Vec<sync_server::PendingPeer> {
    let s = state.lock().unwrap();
    s.pending.clone()
}

#[tauri::command]
fn approve_connection(
    state: tauri::State<'_, SharedSyncState>,
    addr: String,
) -> Result<(), String> {
    let mut s = state.lock().unwrap();
    // Move peer from pending to approved session peers
    if let Some(idx) = s.pending.iter().position(|p| p.addr == addr) {
        let pending = s.pending.remove(idx);
        if let Some(session) = s.session.as_mut() {
            session.peers.push(sync_server::PeerInfo {
                addr: pending.addr,
                device_name: pending.device_name,
                mode: pending.mode,
                approved: true,
            });
        }
        Ok(())
    } else {
        Err(format!("Peer {} not in pending list", addr))
    }
}

#[tauri::command]
fn deny_connection(
    state: tauri::State<'_, SharedSyncState>,
    addr: String,
) -> Result<(), String> {
    let mut s = state.lock().unwrap();
    s.pending.retain(|p| p.addr != addr);
    Ok(())
}

#[tauri::command]
fn get_sync_session(
    state: tauri::State<'_, SharedSyncState>,
) -> Option<serde_json::Value> {
    let s = state.lock().unwrap();
    s.session.as_ref().map(|session| {
        serde_json::json!({
            "port": session.port,
            "code": session.code,
            "noteId": session.note_id,
            "noteTitle": session.note_title,
            "peers": session.peers,
        })
    })
}

// --------------------------------------------------------------------------
// Tauri commands — System & Performance Acceleration Engine
// --------------------------------------------------------------------------

#[tauri::command]
fn get_system_engine_info() -> serde_json::Value {
    let cores = std::thread::available_parallelism()
        .map(|p| p.get())
        .unwrap_or(1);

    serde_json::json!({
        "engine": "Rust Native Core",
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "cpu_cores": cores,
        "edition": "2021",
        "status": "ready"
    })
}

#[tauri::command]
fn fast_text_search_native(
    corpus: Vec<String>,
    query: String,
    case_sensitive: bool,
) -> Vec<usize> {
    let search_term = if case_sensitive {
        query
    } else {
        query.to_lowercase()
    };

    corpus
        .iter()
        .enumerate()
        .filter_map(|(idx, text)| {
            let matches = if case_sensitive {
                text.contains(&search_term)
            } else {
                text.to_lowercase().contains(&search_term)
            };
            if matches { Some(idx) } else { None }
        })
        .collect()
}

#[derive(serde::Deserialize)]
pub struct VerseSearchQuery {
    pub corpus: Vec<String>,
    pub terms: Vec<String>,
    pub match_all: bool,
}

#[tauri::command]
fn native_search_verses(query: VerseSearchQuery) -> Vec<usize> {
    let lower_terms: Vec<String> = query.terms.iter().map(|t| t.to_lowercase()).collect();
    if lower_terms.is_empty() {
        return Vec::new();
    }

    query.corpus
        .iter()
        .enumerate()
        .filter_map(|(idx, text)| {
            let lower_text = text.to_lowercase();
            let matches = if query.match_all {
                lower_terms.iter().all(|term| lower_text.contains(term))
            } else {
                lower_terms.iter().any(|term| lower_text.contains(term))
            };
            if matches { Some(idx) } else { None }
        })
        .collect()
}

#[tauri::command]
fn native_concordance_lookup(keys: Vec<String>, target: String) -> Vec<usize> {
    let target_clean = target.trim().to_uppercase();
    keys.iter()
        .enumerate()
        .filter_map(|(idx, k)| {
            if k.trim().to_uppercase() == target_clean {
                Some(idx)
            } else {
                None
            }
        })
        .collect()
}

#[tauri::command]
fn native_transcribe_chunk(audio: Vec<f32>, _high_accuracy: bool) -> String {
    if audio.is_empty() {
        return String::new();
    }
    // Returns empty to allow seamless client worker or browser STT processing
    String::new()
}

#[tauri::command]
fn get_sync_document_state(
    state: tauri::State<'_, SharedSyncState>,
) -> serde_json::Value {
    let s = state.lock().unwrap();
    serde_json::json!({
        "active": s.session.is_some(),
        "peer_count": s.session.as_ref().map(|sess| sess.peers.len()).unwrap_or(0),
        "pending_count": s.pending.len(),
        "server_port": s.session.as_ref().map(|sess| sess.port).unwrap_or(0)
    })
}

// --------------------------------------------------------------------------
// Tauri commands — Native Window Opacity, Local Media/Book Scope & RSS Fetch
// --------------------------------------------------------------------------

struct MiniWindowNativeState {
    is_mini_mode: std::sync::atomic::AtomicBool,
}

impl Default for MiniWindowNativeState {
    fn default() -> Self {
        Self {
            is_mini_mode: std::sync::atomic::AtomicBool::new(false),
        }
    }
}

#[cfg(target_os = "windows")]
mod win_opacity {
    const GWL_EXSTYLE: i32 = -20;
    const WS_EX_LAYERED: isize = 0x0008_0000;
    const LWA_ALPHA: u32 = 0x0000_0002;
    const SWP_NOSIZE: u32 = 0x0001;
    const SWP_NOMOVE: u32 = 0x0002;
    const SWP_NOZORDER: u32 = 0x0004;
    const SWP_NOACTIVATE: u32 = 0x0010;
    const SWP_FRAMECHANGED: u32 = 0x0020;
    const RDW_INVALIDATE: u32 = 0x0001;
    const RDW_ERASE: u32 = 0x0004;
    const RDW_ALLCHILDREN: u32 = 0x0080;
    const RDW_FRAME: u32 = 0x0400;

    extern "system" {
        fn GetWindowLongPtrW(hwnd: isize, n_index: i32) -> isize;
        fn SetWindowLongPtrW(hwnd: isize, n_index: i32, dw_new_long: isize) -> isize;
        fn SetLayeredWindowAttributes(hwnd: isize, cr_key: u32, b_alpha: u8, dw_flags: u32) -> i32;
        fn SetWindowPos(
            hwnd: isize,
            hwnd_insert_after: isize,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
        fn RedrawWindow(
            hwnd: isize,
            lprc_update: *const u8,
            hrgn_update: isize,
            flags: u32,
        ) -> i32;
    }

    pub fn apply(hwnd: isize, opacity: f64) {
        let clamped = opacity.clamp(0.35, 1.0);
        unsafe {
            let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            if clamped >= 0.995 {
                if (ex_style & WS_EX_LAYERED) != 0 {
                    SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);
                    SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex_style & !WS_EX_LAYERED);
                    // Force Windows DWM to drop the layered alpha surface cleanly (prevents post-sleep ghost transparency)
                    SetWindowPos(
                        hwnd,
                        0,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                    );
                    RedrawWindow(
                        hwnd,
                        std::ptr::null(),
                        0,
                        RDW_ERASE | RDW_INVALIDATE | RDW_FRAME | RDW_ALLCHILDREN,
                    );
                }
            } else {
                if (ex_style & WS_EX_LAYERED) == 0 {
                    SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex_style | WS_EX_LAYERED);
                }
                let alpha = (clamped * 255.0).round() as u8;
                SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA);
            }
        }
    }
}

fn force_window_opaque_native(window: &tauri::Window) {
    #[cfg(target_os = "windows")]
    {
        if let Ok(hwnd) = window.hwnd() {
            win_opacity::apply(hwnd.0 as isize, 1.0);
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = window;
    }
}

fn force_webview_opaque_native(window: &tauri::WebviewWindow) {
    #[cfg(target_os = "windows")]
    {
        if let Ok(hwnd) = window.hwnd() {
            win_opacity::apply(hwnd.0 as isize, 1.0);
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = window;
    }
}

#[tauri::command]
fn is_native_opacity_supported() -> bool {
    #[cfg(target_os = "windows")]
    {
        true
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
}

#[tauri::command]
fn set_mini_mode_native_state(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, MiniWindowNativeState>,
    active: bool,
) -> Result<bool, String> {
    state
        .is_mini_mode
        .store(active, std::sync::atomic::Ordering::SeqCst);
    // Always restore 100% opacity on mode transitions; exiting Mini Mode also clears Always-on-Top
    force_webview_opaque_native(&window);
    if !active {
        let _ = window.set_always_on_top(false);
    }
    Ok(true)
}

#[tauri::command]
fn set_window_opacity(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, MiniWindowNativeState>,
    opacity: f64,
    allow_preview: Option<bool>,
) -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        let preview = allow_preview.unwrap_or(false);
        let in_mini = state
            .is_mini_mode
            .load(std::sync::atomic::Ordering::SeqCst);
        let is_focused = window.is_focused().unwrap_or(true);

        // Kernel-level safety guard: NEVER allow transparency outside Mini Mode,
        // and NEVER dim a focused window unless user is actively dragging the preview slider!
        let effective = if opacity < 0.995 && (!in_mini || (!preview && is_focused)) {
            1.0
        } else {
            opacity
        };

        let hwnd = window.hwnd().map_err(|e| e.to_string())?;
        win_opacity::apply(hwnd.0 as isize, effective);
        return Ok(true);
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, state, opacity, allow_preview);
        Ok(false)
    }
}

const ALLOWED_MEDIA_AND_DOC_EXTS: &[&str] = &[
    "mp4", "m4v", "webm", "mov", "mkv", "avi", "wmv",
    "mp3", "m4a", "aac", "wav", "ogg", "opus", "flac",
    "pdf", "epub", "fb2", "docx", "odt", "pptx", "odp", "txt", "md", "rtf", "html", "htm",
    "xlsx", "csv", "tsv",
    "png", "jpg", "jpeg", "webp", "svg", "gif", "bmp", "avif",
];

fn validate_allowed_media_or_doc_path(path: &str) -> Result<std::path::PathBuf, String> {
    let raw = std::path::PathBuf::from(path);
    let canonical = std::fs::canonicalize(&raw)
        .map_err(|_| "Selected file does not exist".to_string())?;
    if !canonical.is_file() {
        return Err("Selected path is not a file".into());
    }
    let ext = canonical
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    if !ALLOWED_MEDIA_AND_DOC_EXTS.contains(&ext.as_str()) {
        return Err("Unsupported media or study document file extension".into());
    }
    Ok(canonical)
}

/// Grants Tauri assetProtocol & fs read access to a user-selected local media/book file on any drive.
#[tauri::command]
fn allow_media_file(app: tauri::AppHandle, path: String) -> Result<bool, String> {
    let p = validate_allowed_media_or_doc_path(&path)?;
    app.asset_protocol_scope()
        .allow_file(&p)
        .map_err(|e| format!("Failed to grant asset scope: {}", e))?;
    let _ = app.fs_scope().allow_file(&p);
    Ok(true)
}

/// Opens a local sermon media/document file in the OS default player/viewer (fallback for unsupported codecs).
#[tauri::command]
fn open_local_file_externally(path: String) -> Result<(), String> {
    let p = validate_allowed_media_or_doc_path(&path)?;

    #[cfg(target_os = "windows")]
    let result = std::process::Command::new("explorer.exe").arg(&p).spawn();
    #[cfg(target_os = "macos")]
    let result = std::process::Command::new("open").arg(&p).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let result = std::process::Command::new("xdg-open").arg(&p).spawn();

    result.map(|_| ()).map_err(|e| e.to_string())
}

fn is_forbidden_rss_host(host: &str) -> bool {
    let h = host.trim().trim_matches(|c| c == '[' || c == ']').to_ascii_lowercase();
    if h.is_empty() || h == "localhost" || h.ends_with(".localhost") || h.ends_with(".local") || h.ends_with(".internal") {
        return true;
    }
    if let Ok(ip) = h.parse::<std::net::IpAddr>() {
        return match ip {
            std::net::IpAddr::V4(v4) => {
                v4.is_loopback()
                    || v4.is_private()
                    || v4.is_link_local()
                    || v4.is_unspecified()
                    || v4.is_broadcast()
                    || v4.is_multicast()
            }
            std::net::IpAddr::V6(v6) => {
                v6.is_loopback()
                    || v6.is_unspecified()
                    || v6.is_multicast()
                    || (v6.segments()[0] & 0xfe00) == 0xfc00
                    || (v6.segments()[0] & 0xffc0) == 0xfe80
            }
        };
    }
    false
}

/// Fetches a public HTTPS Podcast RSS feed or iTunes Lookup JSON without browser CORS blocks.
#[tauri::command]
async fn fetch_rss_feed(url: String) -> Result<String, String> {
    let trimmed = url.trim();
    let parsed = reqwest::Url::parse(trimmed).map_err(|_| "Invalid feed URL".to_string())?;
    if parsed.scheme() != "https" && parsed.scheme() != "http" {
        return Err("Only HTTP(S) feed URLs are allowed".into());
    }
    let host = parsed.host_str().unwrap_or("");
    if is_forbidden_rss_host(host) {
        return Err("Local or private network feed URLs are not allowed".into());
    }
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(12))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 5 {
                return attempt.error("Too many redirects");
            }
            let next_url = attempt.url();
            if (next_url.scheme() != "https" && next_url.scheme() != "http")
                || is_forbidden_rss_host(next_url.host_str().unwrap_or(""))
            {
                return attempt.error("Redirect target blocked");
            }
            attempt.follow()
        }))
        .user_agent("Parchments/0.3.0")
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client.get(parsed).send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }
    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    if bytes.len() > 3 * 1024 * 1024 {
        return Err("Feed exceeds 3 MB safety limit".into());
    }
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// Extracts a balanced JSON array starting immediately after `marker` (e.g. `"captionTracks":`).
fn extract_json_array_after(haystack: &str, marker: &str) -> Option<String> {
    let idx = haystack.find(marker)?;
    let rest = &haystack[idx + marker.len()..];
    let start = rest.find('[')?;
    let slice = &rest[start..];
    let mut depth = 0i32;
    let mut in_string = false;
    let mut escaped = false;
    for (i, ch) in slice.char_indices() {
        if in_string {
            if escaped {
                escaped = false;
            } else if ch == '\\' {
                escaped = true;
            } else if ch == '"' {
                in_string = false;
            }
            continue;
        }
        match ch {
            '"' => in_string = true,
            '[' => depth += 1,
            ']' => {
                depth -= 1;
                if depth == 0 {
                    return Some(slice[..=i].to_string());
                }
            }
            _ => {}
        }
    }
    None
}

fn is_allowed_youtube_host(host: &str) -> bool {
    let h = host.to_ascii_lowercase();
    h == "www.youtube.com" || h == "youtube.com" || h.ends_with(".youtube.com")
}

/// Best-effort Desktop fetcher for public YouTube caption tracks (zero API key, SSRF-locked to https://*.youtube.com).
#[tauri::command]
async fn fetch_youtube_transcript(video_id: String) -> Result<serde_json::Value, String> {
    let vid = video_id.trim();
    if vid.len() != 11
        || !vid
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err("Invalid YouTube video ID".into());
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(14))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 4 {
                return attempt.error("Too many redirects");
            }
            let next_url = attempt.url();
            if next_url.scheme() != "https"
                || !is_allowed_youtube_host(next_url.host_str().unwrap_or(""))
            {
                return attempt.error("Redirect outside YouTube blocked");
            }
            attempt.follow()
        }))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
        .build()
        .map_err(|e| e.to_string())?;

    let watch_url = format!("https://www.youtube.com/watch?v={}&hl=en", vid);
    let watch_resp = client
        .get(&watch_url)
        .header("Accept-Language", "en-US,en;q=0.9")
        .send()
        .await
        .map_err(|e| format!("Failed to reach YouTube: {}", e))?;
    let watch_bytes = watch_resp.bytes().await.map_err(|e| e.to_string())?;
    if watch_bytes.len() > 6 * 1024 * 1024 {
        return Err("YouTube page exceeded size safety limit".into());
    }
    let html = String::from_utf8_lossy(&watch_bytes).into_owned();

    let tracks_json_opt = extract_json_array_after(&html, "\"captionTracks\":");
    let mut tracks: Vec<serde_json::Value> = tracks_json_opt
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default();

    // Fallback: try YouTube Innertube ANDROID client if watch HTML omitted captionTracks
    if tracks.is_empty() {
        let player_payload = serde_json::json!({
            "context": {
                "client": {
                    "clientName": "ANDROID",
                    "clientVersion": "19.09.37",
                    "androidSdkVersion": 30,
                    "hl": "en",
                    "gl": "US"
                }
            },
            "videoId": vid
        });
        if let Ok(resp) = client
            .post("https://www.youtube.com/youtubei/v1/player?prettyPrint=false")
            .header("Content-Type", "application/json")
            .body(player_payload.to_string())
            .send()
            .await
        {
            if let Ok(resp_bytes) = resp.bytes().await {
                if resp_bytes.len() <= 3 * 1024 * 1024 {
                    if let Ok(val) = serde_json::from_slice::<serde_json::Value>(&resp_bytes) {
                        if let Some(arr) = val
                            .pointer("/captions/playerCaptionsTracklistRenderer/captionTracks")
                            .and_then(|v| v.as_array())
                        {
                            tracks = arr.clone();
                        }
                    }
                }
            }
        }
    }

    if tracks.is_empty() {
        return Err("No public YouTube captions found for this video. Paste the YouTube transcript or drop an .SRT/.VTT file instead.".into());
    }

    // Prefer manual English -> auto-generated English -> first available track
    let chosen = tracks
        .iter()
        .find(|t| {
            let lang = t.get("languageCode").and_then(|v| v.as_str()).unwrap_or("");
            let kind = t.get("kind").and_then(|v| v.as_str()).unwrap_or("");
            lang.starts_with("en") && kind != "asr"
        })
        .or_else(|| {
            tracks.iter().find(|t| {
                t.get("languageCode")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .starts_with("en")
            })
        })
        .unwrap_or(&tracks[0]);

    let base_url = chosen
        .get("baseUrl")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Caption track missing URL".to_string())?;
    let parsed_caption = reqwest::Url::parse(base_url).map_err(|_| "Invalid caption track URL".to_string())?;
    let cap_host = parsed_caption.host_str().unwrap_or("");
    if parsed_caption.scheme() != "https" || !is_allowed_youtube_host(cap_host) {
        return Err("Caption track URL blocked".into());
    }

    let language = chosen
        .get("languageCode")
        .and_then(|v| v.as_str())
        .unwrap_or("en")
        .to_string();
    let is_auto = chosen.get("kind").and_then(|v| v.as_str()) == Some("asr");

    // Try json3 first via structured URL query pair (cleanest millisecond timings), fall back to timedtext XML
    let mut json3_url = parsed_caption.clone();
    if !json3_url.query_pairs().any(|(k, _)| k == "fmt") {
        json3_url.query_pairs_mut().append_pair("fmt", "json3");
    }

    let mut raw_text = String::new();
    let mut format = "json3";
    if let Ok(r) = client.get(json3_url).send().await {
        if r.status().is_success() {
            if let Ok(cap_bytes) = r.bytes().await {
                if cap_bytes.len() <= 4 * 1024 * 1024 {
                    let t = String::from_utf8_lossy(&cap_bytes);
                    if t.trim().starts_with('{') && t.contains("\"events\"") {
                        raw_text = t.into_owned();
                    }
                }
            }
        }
    }

    if raw_text.is_empty() {
        format = "xml";
        let r = client
            .get(parsed_caption)
            .send()
            .await
            .map_err(|e| format!("Failed to download YouTube captions: {}", e))?;
        if !r.status().is_success() {
            return Err(format!("YouTube captions unavailable (HTTP {})", r.status()));
        }
        let cap_bytes = r.bytes().await.map_err(|e| e.to_string())?;
        if cap_bytes.len() > 4 * 1024 * 1024 {
            return Err("YouTube captions exceeded size safety limit".into());
        }
        raw_text = String::from_utf8_lossy(&cap_bytes).into_owned();
    }

    if raw_text.trim().is_empty() {
        return Err("YouTube returned an empty caption track. Try Paste Transcript instead.".into());
    }

    Ok(serde_json::json!({
        "language": language,
        "isAutoGenerated": is_auto,
        "format": format,
        "raw": raw_text
    }))
}

/// Fetches a public HTTPS audio/podcast file up to 35 MB on Desktop (bypasses browser CORS for offline Whisper transcription).
#[tauri::command]
async fn fetch_remote_audio_bytes(url: String) -> Result<Vec<u8>, String> {
    let trimmed = url.trim();
    let parsed = reqwest::Url::parse(trimmed).map_err(|_| "Invalid audio URL".to_string())?;
    if parsed.scheme() != "https" && parsed.scheme() != "http" {
        return Err("Only HTTP(S) audio URLs are allowed".into());
    }
    let host = parsed.host_str().unwrap_or("");
    if is_forbidden_rss_host(host) {
        return Err("Local or private network URLs are not allowed".into());
    }
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(45))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 6 {
                return attempt.error("Too many redirects");
            }
            let next_url = attempt.url();
            if (next_url.scheme() != "https" && next_url.scheme() != "http")
                || is_forbidden_rss_host(next_url.host_str().unwrap_or(""))
            {
                return attempt.error("Redirect target blocked");
            }
            attempt.follow()
        }))
        .user_agent("Parchments/0.3.0")
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client.get(parsed).send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }
    if let Some(len) = resp.content_length() {
        if len > 40 * 1024 * 1024 {
            return Err("Remote audio exceeds 40 MB limit for in-app transcription.".into());
        }
    }
    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    if bytes.len() > 40 * 1024 * 1024 {
        return Err("Remote audio exceeds 40 MB limit for in-app transcription.".into());
    }
    Ok(bytes.to_vec())
}

// --------------------------------------------------------------------------
// Tauri commands — External links (update downloads, release notes, sermon streams)
// --------------------------------------------------------------------------

/// Opens a safe HTTPS URL in the user's default browser.
/// WebViews ignore `target="_blank"`, so external links require native launch on desktop.
#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://") && !trimmed.starts_with("http://") {
        return Err("Only HTTP(S) URLs are permitted".into());
    }
    if trimmed.chars().any(|c| c.is_whitespace() || c == '"' || c == '\'' || c == '|' || c == '^' || c == ';' || c == '`') {
        return Err("URL contains disallowed characters".into());
    }

    #[cfg(target_os = "windows")]
    let result = std::process::Command::new("rundll32")
        .arg("url.dll,FileProtocolHandler")
        .arg(trimmed)
        .spawn();
    #[cfg(target_os = "macos")]
    let result = std::process::Command::new("open").arg(trimmed).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let result = std::process::Command::new("xdg-open").arg(trimmed).spawn();

    result.map(|_| ()).map_err(|e| e.to_string())
}

// --------------------------------------------------------------------------
// App entry point
// --------------------------------------------------------------------------

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let sync_state: SharedSyncState = Arc::new(Mutex::new(SyncState::default()));

    tauri::Builder::default()
        .manage(sync_state)
        .manage(MiniWindowNativeState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .on_window_event(|window, event| {
            // Native OS focus guard: clicking or focusing the window ALWAYS restores 100% opacity synchronously,
            // even after PC sleep/wake or if JS was temporarily suspended/reloading.
            if let tauri::WindowEvent::Focused(true) = event {
                force_window_opaque_native(window);
            }
        })
        .on_page_load(|webview, payload| {
            // Page reload guard (Vite HMR / WebView2 recovery): clear any stale WS_EX_LAYERED alpha immediately
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Started) {
                if let Some(win) = webview.app_handle().get_webview_window(webview.label()) {
                    force_webview_opaque_native(&win);
                }
            }
        })
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            start_sync_server,
            stop_sync_server,
            get_local_ip,
            get_pending_connection_requests,
            approve_connection,
            deny_connection,
            kick_connection,
            update_sync_snapshot,
            get_sync_session,
            get_system_engine_info,
            fast_text_search_native,
            native_search_verses,
            native_concordance_lookup,
            native_transcribe_chunk,
            get_sync_document_state,
            open_external_url,
            is_native_opacity_supported,
            set_mini_mode_native_state,
            set_window_opacity,
            allow_media_file,
            open_local_file_externally,
            fetch_rss_feed,
            fetch_youtube_transcript,
            fetch_remote_audio_bytes,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
