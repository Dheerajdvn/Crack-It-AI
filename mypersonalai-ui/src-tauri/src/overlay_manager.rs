use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager, WebviewWindow};
use windows_sys::Win32::Foundation::GetLastError;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OverlayStatus {
    pub visible: bool,
    pub always_on_top: bool,
    pub hotkey_alt_space: String,
    pub hotkey_alt_i: String,
    pub capture_exclusion_active: bool,
}

/// Applies Windows native screen-capture exclusion (WDA_EXCLUDEFROMCAPTURE = 0x11)
/// to the specified window HWND. If exclude is false, resets to WDA_NONE (0x00).
pub fn apply_capture_exclusion(window: &WebviewWindow, exclude: bool) -> Result<bool, String> {
    let raw_hwnd = window
        .hwnd()
        .map_err(|e| format!("Failed to get HWND from WebviewWindow: {}", e))?;

    let hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
    let affinity = if exclude {
        WDA_EXCLUDEFROMCAPTURE
    } else {
        WDA_NONE
    };

    unsafe {
        let res = SetWindowDisplayAffinity(hwnd, affinity);
        if res != 0 {
            println!(
                "[Overlay] SetWindowDisplayAffinity succeeded for HWND {:?} (Affinity: {:#X})",
                hwnd, affinity
            );
            Ok(true)
        } else {
            let err_code = GetLastError();
            let err_msg = format!(
                "SetWindowDisplayAffinity failed for HWND {:?} (Affinity: {:#X}, Windows Error Code: {})",
                hwnd, affinity, err_code
            );
            eprintln!("[Overlay] ERROR: {}", err_msg);
            Err(err_msg)
        }
    }
}

pub struct OverlayManager {
    pub visible: Arc<Mutex<bool>>,
    pub always_on_top: Arc<Mutex<bool>>,
    pub capture_exclusion_enabled: Arc<Mutex<bool>>,
}

impl OverlayManager {
    pub fn new() -> Self {
        Self {
            visible: Arc::new(Mutex::new(false)),
            always_on_top: Arc::new(Mutex::new(true)),
            capture_exclusion_enabled: Arc::new(Mutex::new(true)),
        }
    }

    pub fn is_visible(&self) -> bool {
        *self.visible.lock().unwrap()
    }

    pub fn is_capture_exclusion_enabled(&self) -> bool {
        *self.capture_exclusion_enabled.lock().unwrap()
    }

    pub fn get_status(&self) -> OverlayStatus {
        OverlayStatus {
            visible: self.is_visible(),
            always_on_top: *self.always_on_top.lock().unwrap(),
            hotkey_alt_space: "Disabled (Windows conflict)".to_string(),
            hotkey_alt_i: "Alt+I".to_string(),
            capture_exclusion_active: self.is_capture_exclusion_enabled(),
        }
    }

    pub fn set_capture_exclusion(&self, app: &AppHandle, enabled: bool) -> Result<bool, String> {
        let mut guard = self.capture_exclusion_enabled.lock().unwrap();
        *guard = enabled;
        if let Some(window) = app.get_webview_window("overlay") {
            apply_capture_exclusion(&window, enabled)
        } else {
            Ok(false)
        }
    }

    pub fn show_overlay(&self, app: &AppHandle) -> Result<bool, String> {
        let mut guard = self.visible.lock().unwrap();
        *guard = true;

        if let Some(window) = app.get_webview_window("overlay") {
            let _ = window.show();
            let _ = window.set_focus();
            let exclude = *self.capture_exclusion_enabled.lock().unwrap();
            if let Err(e) = apply_capture_exclusion(&window, exclude) {
                eprintln!("[Overlay] Warning applying capture exclusion on show: {}", e);
            }
        }
        Ok(true)
    }

    pub fn hide_overlay(&self, app: &AppHandle) -> Result<bool, String> {
        let mut guard = self.visible.lock().unwrap();
        *guard = false;

        if let Some(window) = app.get_webview_window("overlay") {
            let _ = window.hide();
        }
        Ok(false)
    }

    pub fn toggle_overlay(&self, app: &AppHandle) -> Result<bool, String> {
        let current = self.is_visible();
        if current {
            self.hide_overlay(app)
        } else {
            self.show_overlay(app)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_overlay_manager_initial_state() {
        let manager = OverlayManager::new();
        assert!(!manager.is_visible());
        let status = manager.get_status();
        assert_eq!(status.hotkey_alt_space, "Disabled (Windows conflict)");
        assert_eq!(status.hotkey_alt_i, "Alt+I");
        assert!(status.capture_exclusion_active);
    }
}
