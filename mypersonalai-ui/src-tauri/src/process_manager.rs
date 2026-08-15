use std::process::{Child, Command};
use std::sync::{Arc, Mutex};
use serde::{Deserialize, Serialize};

#[cfg(target_os = "windows")]
use windows_sys::Win32::Foundation::HANDLE;
#[cfg(target_os = "windows")]
use windows_sys::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, SetInformationJobObject,
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SidecarState {
    pub qdrant_port: u16,
    pub backend_ready: bool,
}

pub struct ProcessManager {
    pub state: Arc<Mutex<SidecarState>>,
    _qdrant_child: Option<Child>,
    #[cfg(target_os = "windows")]
    _job_handle: Option<HANDLE>,
}

impl ProcessManager {
    pub fn new(qdrant_port: u16) -> Self {
        Self {
            state: Arc::new(Mutex::new(SidecarState {
                qdrant_port,
                backend_ready: true, // Rust backend is instantly ready!
            })),
            _qdrant_child: None,
            #[cfg(target_os = "windows")]
            _job_handle: None,
        }
    }

    pub fn launch_sidecars(&mut self) -> Result<(), String> {
        let state_guard = self.state.lock().unwrap();
        let qdrant_port = state_guard.qdrant_port;
        drop(state_guard);

        println!("[ProcessManager] Launching sidecars: QdrantPort={}", qdrant_port);

        // Resolve qdrant.exe binary path dynamically
        let exe_dir = std::env::current_exe()
            .ok()
            .and_then(|p| p.parent().map(|p| p.to_path_buf()))
            .unwrap_or_else(|| std::path::PathBuf::from("."));

        let candidate_paths = vec![
            exe_dir.join("qdrant.exe"),
            exe_dir.join("tools").join("qdrant.exe"),
            exe_dir.join("tools").join("qdrant").join("qdrant.exe"),
            std::path::PathBuf::from("qdrant.exe"),
            std::path::PathBuf::from("tools/qdrant.exe"),
            std::path::PathBuf::from("tools/qdrant/qdrant.exe"),
        ];

        let qdrant_binary = candidate_paths
            .into_iter()
            .find(|p| p.exists())
            .unwrap_or_else(|| std::path::PathBuf::from("qdrant.exe"));

        let qdrant_cmd = Command::new(&qdrant_binary)
            .arg("--port")
            .arg(qdrant_port.to_string())
            .spawn();

        match qdrant_cmd {
            Ok(child) => {
                println!("[ProcessManager] Spawned qdrant.exe sidecar ({:?}) with PID {}", qdrant_binary, child.id());
                #[cfg(target_os = "windows")]
                if let Ok(Some(h)) = create_windows_job_object() {
                    assign_process_to_job(h, child.id());
                    self._job_handle = Some(h);
                }
                self._qdrant_child = Some(child);
            }
            Err(e) => {
                println!("[ProcessManager] Notice: qdrant.exe not found or failed to launch at {:?}: {}. Skipping vector sidecar for now.", qdrant_binary, e);
            }
        }

        Ok(())
    }
}

#[cfg(target_os = "windows")]
fn create_windows_job_object() -> Result<Option<HANDLE>, String> {
    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job == 0 {
            return Err("CreateJobObjectW failed".into());
        }
        let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        
        let success = SetInformationJobObject(
            job,
            9, // JobObjectExtendedLimitInformation
            &info as *const _ as *const std::ffi::c_void,
            std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        );
        if success == 0 {
            return Err("SetInformationJobObject failed".into());
        }
        Ok(Some(job))
    }
}

#[cfg(target_os = "windows")]
fn assign_process_to_job(job: HANDLE, pid: u32) {
    unsafe {
        use windows_sys::Win32::Foundation::CloseHandle;
        use windows_sys::Win32::System::Threading::{OpenProcess, PROCESS_SET_QUOTA, PROCESS_TERMINATE};
        let process_handle = OpenProcess(PROCESS_SET_QUOTA | PROCESS_TERMINATE, 0, pid);
        if process_handle != 0 {
            let _ = AssignProcessToJobObject(job, process_handle);
            CloseHandle(process_handle);
        }
    }
}
