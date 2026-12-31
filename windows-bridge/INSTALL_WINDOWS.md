# JARVIS Windows PC Control — Installation & Testing Guide

This package connects your existing **JARVIS HUD** website to your **Windows PC** securely using:

1. **Gemini Function Calling** (`POST /api/jarvis` + `POST /api/jarvis/tool-result`)
2. **Chrome Extension (Manifest V3)** (`windows-bridge/extension/`)
3. **Chrome Native Messaging** (`stdio`, zero public network ports!)
4. **Python Local Windows Agent** (`windows-bridge/native-host/jarvis_windows_agent.py`)

---

## Security Architecture

- **No public ports**: The Python agent never runs an HTTP/WebSocket server. It speaks only to Chrome over `stdin`/`stdout` length-prefixed JSON.
- **Single-extension binding**: `com.jarvis.windows_agent.json` restricts `allowed_origins` strictly to your own 32-character Chrome Extension ID.
- **Zero arbitrary shell execution**: The agent has no `os.system`, `eval`, `exec`, or `subprocess(..., shell=True)` calls.
- **Strict allowlists**: Only approved apps (`chrome`, `whatsapp_web`, `youtube`, `notepad`, `calculator`, `file_explorer`, `paint`, `settings`, `task_manager`, `snipping_tool`, `vs_code`, `spotify`) and allowlisted shortcuts are accepted.
- **Mandatory confirmation**: Sending WhatsApp messages, opening WhatsApp calling interface, taking screenshots, and toggling WhatsApp call screening always require explicit HUD confirmation.
- **Truthful reporting**: Every action returns its real execution result (`ok`, `status`, `message`, `error`) back to Gemini. JARVIS never claims a WhatsApp call completed when only the interface was opened.

---

## Prerequisites (Windows 10 / 11)

- **Google Chrome** (latest)
- **Python 3.10+** installed with **"Add Python to PATH"** checked

---

## Step 1: Copy Bridge Files to Your PC

Copy the `windows-bridge` folder to a permanent path on your Windows PC, for example:

```text
C:\JARVIS\windows-bridge\
├── extension\
│   ├── manifest.json
│   ├── service_worker.js
│   ├── content_bridge.js
│   ├── popup.html
│   └── popup.js
└── native-host\
    ├── com.jarvis.windows_agent.json
    ├── run_agent.bat
    ├── jarvis_windows_agent.py
    ├── requirements.txt
    ├── install_windows.ps1
    └── uninstall_windows.ps1
```

> You can also inspect and copy every file directly from inside JARVIS: click **PC OFFLINE** in the top bar → **INSTALL FILES** tab.

---

## Step 2: Load the Chrome Extension

1. Open Chrome and navigate to `chrome://extensions`.
2. Toggle **Developer mode** ON (top-right corner).
3. Click **Load unpacked** and select `C:\JARVIS\windows-bridge\extension`.
4. Copy the **32-character Extension ID** shown on the extension card (or click the extension icon in Chrome's toolbar → **Copy Extension ID**).

> If you host JARVIS at a custom domain later, add that origin to `content_scripts.matches` and `externally_connectable.matches` in `manifest.json`, and to `ALLOWED_ORIGINS` in `service_worker.js`.

---

## Step 3: Register the Windows Native Messaging Host

1. Open **PowerShell** inside `C:\JARVIS\windows-bridge\native-host`.
2. Run the installer with your exact Extension ID:

```powershell
powershell -ExecutionPolicy Bypass -File .\install_windows.ps1 -ExtensionId YOUR_32_CHAR_EXTENSION_ID
```

This script:
- Installs `pyautogui`, `Pillow`, and `pygetwindow`.
- Updates `com.jarvis.windows_agent.json` with your exact Extension ID and launcher path.
- Registers `HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.jarvis.windows_agent` (current user only; no admin rights needed).

---

## Step 4: Verify Connection in JARVIS

1. Reload the extension in `chrome://extensions`.
2. Refresh your JARVIS web app tab.
3. Click the **PC BRIDGE** button in the top bar (`PC OFFLINE` → `EXT ONLY` → `PC LINKED`).
4. Click **TEST LINK** inside the modal. You should see:
   - **Chrome Extension**: `CONNECTED`
   - **Python Native Agent**: `LINKED` (showing Python version, Windows version, and screen resolution)
   - Capabilities: `pyautogui OK`, `Pillow OK`, `pygetwindow OK`

---

## Step 5: Test Real Actions

Try these voice or typed commands:

- **Application Control**:
  - `"Open Notepad"`
  - `"Open Calculator"`
  - `"Open File Explorer"`
  - `"Open Chrome"`
- **Keyboard & Mouse**:
  - `"Type Hello from JARVIS"`
  - `"Press Ctrl+S"`
  - `"Scroll down"`
  - `"Switch window"`
  - `"Take a screenshot"` *(will request confirmation on HUD, then save PNG to `Pictures\JARVIS_Screenshots` and show a preview in the Action Log)*
- **Browser Control**:
  - `"Search Google for latest Windows 11 shortcuts"`
  - `"Open a new tab"`
  - `"List my open tabs"`
  - `"Go back"` / `"Refresh this page"`
- **WhatsApp**:
  - `"Open WhatsApp chat with Rahul and prepare message I am on my way"` *(opens chat with draft, does not send)*
  - `"Send WhatsApp message to Rahul saying I will reach in 10 minutes"` *(asks confirmation first; opens WhatsApp Web and attempts Send, reporting honestly if manual Send is required)*
  - `"Open WhatsApp call for Mummy"` *(asks confirmation; opens WhatsApp Web chat/calling interface and honestly informs you no automated call was placed)*

---

## Managing Permissions & Logs

- Click **PC LINKED** in the top bar → **PERMISSIONS** to toggle **Application Control**, **Keyboard & Mouse**, **Browser Control**, **WhatsApp Control**, or **Screenshots** ON/OFF at any time.
- View real execution results and screenshot previews under **ACTION LOG**.
- Local Windows audit logs are written exclusively on your PC to:
  `%LOCALAPPDATA%\JARVIS\agent.log`

---

## Uninstall

To remove the Native Messaging registration cleanly:

```powershell
powershell -ExecutionPolicy Bypass -File .\uninstall_windows.ps1
```

Then remove the extension in `chrome://extensions`.
