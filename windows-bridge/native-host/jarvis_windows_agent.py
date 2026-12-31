#!/usr/bin/env python3
"""
JARVIS Secure Windows Local Agent (Chrome Native Messaging Host)

Security Guarantees:
- Communicates EXCLUSIVELY via Chrome Native Messaging stdio framing (never listens on network ports).
- Only the Chrome extension ID listed in com.jarvis.windows_agent.json can invoke this host.
- Zero arbitrary shell execution: no os.system, no eval/exec, no subprocess(..., shell=True).
- Strict allowlist for applications, shortcuts, and argument bounds.
- Sensitive actions (take_screenshot) require confirmed=True explicitly passed by the user HUD.
"""

from __future__ import annotations

import base64
import io
import json
import os
import platform
import shutil
import struct
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

# Optional automation packages (gracefully reported if missing)
try:
    import pyautogui  # type: ignore

    pyautogui.FAILSAFE = True
    pyautogui.PAUSE = 0.08
    HAS_PYAUTOGUI = True
except Exception:
    pyautogui = None
    HAS_PYAUTOGUI = False

try:
    from PIL import ImageGrab  # type: ignore

    HAS_PILLOW = True
except Exception:
    ImageGrab = None
    HAS_PILLOW = False

try:
    import pygetwindow as gw  # type: ignore

    HAS_PYGETWINDOW = True
except Exception:
    gw = None
    HAS_PYGETWINDOW = False


# Strict allowlist of approved Windows applications (no arbitrary paths from AI)
APPROVED_APPS: dict[str, dict[str, Any]] = {
    "chrome": {"type": "exe", "candidates": ["chrome", r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"], "label": "Google Chrome"},
    "whatsapp_web": {"type": "url", "target": "https://web.whatsapp.com", "label": "WhatsApp Web"},
    "youtube": {"type": "url", "target": "https://www.youtube.com", "label": "YouTube"},
    "notepad": {"type": "exe", "candidates": ["notepad.exe"], "label": "Notepad"},
    "calculator": {"type": "exe", "candidates": ["calc.exe"], "label": "Calculator"},
    "file_explorer": {"type": "exe", "candidates": ["explorer.exe"], "label": "File Explorer"},
    "paint": {"type": "exe", "candidates": ["mspaint.exe"], "label": "Paint"},
    "settings": {"type": "uri", "target": "ms-settings:", "label": "Windows Settings"},
    "task_manager": {"type": "exe", "candidates": ["taskmgr.exe"], "label": "Task Manager"},
    "snipping_tool": {"type": "exe", "candidates": ["SnippingTool.exe"], "label": "Snipping Tool"},
    "vs_code": {"type": "exe", "candidates": ["code", os.path.expandvars(r"%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe")], "label": "Visual Studio Code"},
    "spotify": {"type": "exe", "candidates": ["spotify", os.path.expandvars(r"%APPDATA%\Spotify\Spotify.exe")], "label": "Spotify"},
}

# Strict allowlist mapping to pyautogui key tuples
SHORTCUT_MAP: dict[str, tuple[str, ...]] = {
    "ctrl+c": ("ctrl", "c"),
    "ctrl+v": ("ctrl", "v"),
    "ctrl+x": ("ctrl", "x"),
    "ctrl+a": ("ctrl", "a"),
    "ctrl+z": ("ctrl", "z"),
    "ctrl+y": ("ctrl", "y"),
    "ctrl+s": ("ctrl", "s"),
    "ctrl+f": ("ctrl", "f"),
    "ctrl+t": ("ctrl", "t"),
    "ctrl+w": ("ctrl", "w"),
    "ctrl+l": ("ctrl", "l"),
    "ctrl+n": ("ctrl", "n"),
    "ctrl+shift+t": ("ctrl", "shift", "t"),
    "ctrl+tab": ("ctrl", "tab"),
    "ctrl+shift+tab": ("ctrl", "shift", "tab"),
    "alt+tab": ("alt", "tab"),
    "alt+f4": ("alt", "f4"),
    "win+d": ("win", "d"),
    "win+e": ("win", "e"),
    "win+l": ("win", "l"),
    "enter": ("enter",),
    "escape": ("escape",),
    "backspace": ("backspace",),
    "tab": ("tab",),
    "space": ("space",),
    "up": ("up",),
    "down": ("down",),
    "left": ("left",),
    "right": ("right",),
    "page_up": ("pageup",),
    "page_down": ("pagedown",),
    "home": ("home",),
    "end": ("end",),
    "f5": ("f5",),
    "volume_up": ("volumeup",),
    "volume_down": ("volumedown",),
    "volume_mute": ("volumemute",),
    "media_play_pause": ("playpause",),
    "media_next": ("nexttrack",),
    "media_prev": ("prevtrack",),
}

LOG_DIR = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "JARVIS"
LOG_FILE = LOG_DIR / "agent.log"
SCREENSHOT_DIR = Path.home() / "Pictures" / "JARVIS_Screenshots"


def write_audit_log(entry: dict[str, Any]) -> None:
    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        record = {"ts": datetime.now().isoformat(timespec="seconds"), **entry}
        with LOG_FILE.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(record, ensure_ascii=False) + "\n")
    except Exception:
        pass


def read_native_message() -> dict[str, Any] | None:
    raw_len = sys.stdin.buffer.read(4)
    if len(raw_len) < 4:
        return None
    msg_len = struct.unpack("<I", raw_len)[0]
    if msg_len == 0 or msg_len > 10 * 1024 * 1024:
        return None
    payload = sys.stdin.buffer.read(msg_len)
    if len(payload) < msg_len:
        return None
    return json.loads(payload.decode("utf-8"))


def send_native_message(message: dict[str, Any]) -> None:
    encoded = json.dumps(message, ensure_ascii=False).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(encoded)))
    sys.stdout.buffer.write(encoded)
    sys.stdout.buffer.flush()


def get_screen_size() -> tuple[int, int]:
    if HAS_PYAUTOGUI:
        try:
            size = pyautogui.size()
            return int(size.width), int(size.height)
        except Exception:
            pass
    return 1920, 1080


def handle_ping() -> dict[str, Any]:
    w, h = get_screen_size()
    return {
        "ok": True,
        "status": "connected",
        "message": "JARVIS Windows Python agent is online.",
        "data": {
            "agent": "jarvis_windows_agent",
            "version": "1.0.0",
            "os": f"{platform.system()} {platform.release()}",
            "python": platform.python_version(),
            "screen": f"{w}x{h}",
            "capabilities": {
                "pyautogui": HAS_PYAUTOGUI,
                "pillow": HAS_PILLOW,
                "pygetwindow": HAS_PYGETWINDOW,
            },
        },
    }


def handle_open_application(args: dict[str, Any]) -> dict[str, Any]:
    app_key = str(args.get("app", "")).strip().lower()
    spec = APPROVED_APPS.get(app_key)
    if not spec:
        return {"ok": False, "status": "blocked", "error": f"Application '{app_key}' is not in the approved allowlist."}

    if spec["type"] in ("url", "uri"):
        target = spec["target"]
        if platform.system() == "Windows":
            os.startfile(target)  # noqa: S606 - strictly allowlisted URL/URI
        else:
            return {"ok": False, "status": "unsupported_os", "error": "URI launching requires Windows."}
        return {"ok": True, "status": "succeeded", "message": f"Launched {spec['label']}."}

    for candidate in spec["candidates"]:
        resolved = candidate if os.path.isabs(candidate) and os.path.exists(candidate) else shutil.which(candidate)
        if resolved:
            subprocess.Popen(
                [resolved],
                shell=False,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                close_fds=True,
            )
            return {"ok": True, "status": "succeeded", "message": f"Opened {spec['label']}."}

    return {"ok": False, "status": "not_found", "error": f"Could not find executable for {spec['label']} on this PC."}


def handle_type_text(args: dict[str, Any]) -> dict[str, Any]:
    if not HAS_PYAUTOGUI:
        return {"ok": False, "status": "missing_dependency", "error": "pyautogui is not installed. Run pip install -r requirements.txt."}
    text = str(args.get("text", ""))[:500]
    if not text:
        return {"ok": False, "status": "invalid_args", "error": "No text provided to type."}
    press_enter = bool(args.get("pressEnter", False))
    pyautogui.write(text, interval=0.015)
    if press_enter:
        pyautogui.press("enter")
    return {"ok": True, "status": "succeeded", "message": f"Typed {len(text)} character(s) into the active window."}


def handle_press_shortcut(args: dict[str, Any]) -> dict[str, Any]:
    if not HAS_PYAUTOGUI:
        return {"ok": False, "status": "missing_dependency", "error": "pyautogui is not installed."}
    shortcut = str(args.get("shortcut", "")).strip().lower()
    keys = SHORTCUT_MAP.get(shortcut)
    if not keys:
        return {"ok": False, "status": "blocked", "error": f"Shortcut '{shortcut}' is not in the allowlist."}
    if len(keys) == 1:
        pyautogui.press(keys[0])
    else:
        pyautogui.hotkey(*keys)
    return {"ok": True, "status": "succeeded", "message": f"Pressed shortcut {shortcut}."}


def handle_scroll_page(args: dict[str, Any]) -> dict[str, Any]:
    if not HAS_PYAUTOGUI:
        return {"ok": False, "status": "missing_dependency", "error": "pyautogui is not installed."}
    direction = str(args.get("direction", "down")).lower()
    try:
        amount = max(1, min(10, int(args.get("amount", 3))))
    except Exception:
        amount = 3
    delta = amount * 180
    if direction == "up":
        pyautogui.scroll(delta)
    elif direction == "down":
        pyautogui.scroll(-delta)
    elif direction == "left":
        pyautogui.hscroll(-delta)
    elif direction == "right":
        pyautogui.hscroll(delta)
    else:
        return {"ok": False, "status": "invalid_args", "error": "Invalid scroll direction."}
    return {"ok": True, "status": "succeeded", "message": f"Scrolled {direction} by {amount} step(s)."}


def handle_move_click_mouse(args: dict[str, Any]) -> dict[str, Any]:
    if not HAS_PYAUTOGUI:
        return {"ok": False, "status": "missing_dependency", "error": "pyautogui is not installed."}
    w, h = get_screen_size()
    try:
        x = int(args.get("x", -1))
        y = int(args.get("y", -1))
    except Exception:
        return {"ok": False, "status": "invalid_args", "error": "Coordinates must be integers."}
    if x < 0 or y < 0 or x > w or y > h:
        return {"ok": False, "status": "out_of_bounds", "error": f"Coordinates ({x}, {y}) exceed screen bounds ({w}x{h})."}
    button = str(args.get("button", "left")).lower()
    pyautogui.moveTo(x, y, duration=0.18)
    if button == "left":
        pyautogui.click(x, y)
    elif button == "right":
        pyautogui.rightClick(x, y)
    elif button == "double":
        pyautogui.doubleClick(x, y)
    elif button != "none":
        return {"ok": False, "status": "invalid_args", "error": "Invalid mouse button."}
    return {"ok": True, "status": "succeeded", "message": f"Moved cursor to ({x}, {y}) with action '{button}'."}


def handle_switch_window(args: dict[str, Any]) -> dict[str, Any]:
    title_kw = str(args.get("windowTitle", "")).strip()
    if title_kw and HAS_PYGETWINDOW:
        matches = [w for w in gw.getAllWindows() if title_kw.lower() in (w.title or "").lower()]
        if matches:
            win = matches[0]
            try:
                if win.isMinimized:
                    win.restore()
                win.activate()
                time.sleep(0.1)
                return {"ok": True, "status": "succeeded", "message": f"Switched to window '{win.title}'."}
            except Exception as exc:
                return {"ok": False, "status": "failed", "error": f"Could not focus window: {exc}"}
        return {"ok": False, "status": "not_found", "error": f"No open window matching '{title_kw}' was found."}

    if HAS_PYAUTOGUI:
        pyautogui.hotkey("alt", "tab")
        return {"ok": True, "status": "succeeded", "message": "Switched to the previous window (Alt+Tab)."}
    return {"ok": False, "status": "missing_dependency", "error": "Install pyautogui and pygetwindow to switch windows."}


def handle_take_screenshot(args: dict[str, Any], confirmed: bool) -> dict[str, Any]:
    if not confirmed:
        return {
            "ok": False,
            "status": "confirmation_required",
            "error": "Screenshot capture requires explicit user confirmation.",
        }
    if not HAS_PILLOW:
        return {"ok": False, "status": "missing_dependency", "error": "Pillow is not installed. Run pip install -r requirements.txt."}

    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"jarvis_{datetime.now().strftime('%Y%m%d_%H%M%S')}.png"
    save_path = (SCREENSHOT_DIR / filename).resolve()
    if not str(save_path).startswith(str(SCREENSHOT_DIR.resolve()) + os.sep):
        return {"ok": False, "status": "blocked", "error": "Invalid screenshot save path."}

    img = ImageGrab.grab()
    img.save(save_path, format="PNG")

    # Small JPEG thumbnail for displaying in the HUD
    thumb = img.copy()
    thumb.thumbnail((640, 360))
    buf = io.BytesIO()
    thumb.convert("RGB").save(buf, format="JPEG", quality=72)
    b64_thumb = base64.b64encode(buf.getvalue()).decode("ascii")

    return {
        "ok": True,
        "status": "succeeded",
        "message": f"Screenshot saved to {save_path}.",
        "data": {
            "path": str(save_path),
            "size": f"{img.width}x{img.height}",
            "thumbnailDataUrl": f"data:image/jpeg;base64,{b64_thumb}",
        },
    }


def dispatch(request: dict[str, Any]) -> dict[str, Any]:
    action = str(request.get("action", "")).strip()
    args = request.get("args") if isinstance(request.get("args"), dict) else {}
    confirmed = bool(request.get("confirmed", False))

    if action in ("ping", "get_status"):
        return handle_ping()
    if action == "open_application":
        return handle_open_application(args)
    if action == "type_text":
        return handle_type_text(args)
    if action == "press_shortcut":
        return handle_press_shortcut(args)
    if action == "scroll_page":
        return handle_scroll_page(args)
    if action == "move_click_mouse":
        return handle_move_click_mouse(args)
    if action == "switch_window":
        return handle_switch_window(args)
    if action == "take_screenshot":
        return handle_take_screenshot(args, confirmed)

    return {"ok": False, "status": "not_allowlisted", "error": f"Action '{action}' is not allowed."}


def main() -> None:
    while True:
        req = read_native_message()
        if req is None:
            break
        try:
            result = dispatch(req)
        except Exception as exc:
            result = {"ok": False, "status": "agent_error", "error": str(exc)}
        write_audit_log({
            "action": req.get("action"),
            "confirmed": bool(req.get("confirmed", False)),
            "ok": bool(result.get("ok", False)),
            "status": result.get("status"),
        })
        send_native_message(result)


if __name__ == "__main__":
    main()
