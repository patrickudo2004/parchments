# 100% In-App Zero-Server Sharing & Privacy

Parchments was architected on a strict privacy covenant: **Your sermons, private prayers, and study libraries never touch third-party cloud servers or external relays.**

![Zero-Server Share Note Hub](/screenshots/features-v030/feat_share_airgap.webp)

---

## 🔒 The Privacy Covenant

* **No Account Required**: Start studying and writing immediately with zero registration or tracking.
* **Encrypted Offline Scripture DB**: Bundled offline Bible libraries are protected locally with WebCrypto AES-GCM encryption and decrypted strictly on-device at render time.
* **100% On-Device Voice & Semantic AI**: Both Whisper voice dictation and MiniLM semantic search run inside local WebAssembly workers—zero audio or text is sent to external AI servers.

---

## 📡 Three Private Ways to Share Inside Parchments

Click **SHARE** in the TopBar (or **Share Note** in any editor header) to open the unified sharing hub:

### 1. Instant Offline Air-Gap QR (Zero Wi-Fi Needed)
* Works completely offline—even in Airplane Mode!
* Short notes render as a crisp single QR code; longer sermons automatically stream as a smooth **animated multi-frame QR sequence** scanned directly by another phone, tablet, or laptop camera inside Parchments.

### 2. AES-256-GCM Passphrase-Locked `.parchment` Bundles
* Export any formatted note (including embedded images and tables) as a tamper-evident **`.parchment`** archive encrypted with **AES-256-GCM** (PBKDF2-SHA256 passphrase derivation).
* Send the locked `.parchment` file over WhatsApp, email, or USB drive—only someone with your passphrase can decrypt and import it inside Parchments.

### 3. Hardened Live Local Wi-Fi Co-Edit & iPad/Browser Follow (Desktop Host)
* On Desktop, Parchments starts an embedded dual **HTTP + WebSocket** Rust server right on your local Wi-Fi or mobile hotspot using **Yjs CRDTs** for conflict-free simultaneous editing.
* **Knock-to-Join Approval & Per-Peer Kick**: Every joining device knocks for host approval before entering, and the host can remove any peer instantly.
* **Automatic Pre-Session Backup**: Before a live co-edit begins, Parchments saves an automatic snapshot with 1-click **Restore Backup** safety.
* **iPad / Phone Browser Follow**: Open the host link on any tablet or phone browser on the same Wi-Fi to follow live preaching updates with zero install.

---

## 💾 Physical `.md` Folder Sovereignty & 30-Day Trash

In Local Folder Mode (Windows, macOS, Linux & Android `Documents/Parchments`), every manuscript is a real plain-text `.md` file on your hardware—interoperable forever with Obsidian, VS Code, and Git, and safeguarded by 30-day Trash recovery.
