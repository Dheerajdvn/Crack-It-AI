# Instructions for AI Coding Subagents: MyPersonalAI

## 1. Project Mission & Invariants

You are working on **MyPersonalAI**, a standalone local Windows desktop AI assistant.

### Strict Architecture Invariants:
1. **Frontend**: Tauri v2 + React 18 + TypeScript + Vite + Tailwind CSS.
2. **Backend**: Pure Rust (running directly inside the Tauri container). NO Java sidecars.
3. **Data**: Local SQLite 3 (`rusqlite`) for relational data; local Qdrant binary (`qdrant.exe` sidecar) for vector storage.
4. **Dynamic Ports**: Qdrant MUST allocate dynamic free ports at runtime.
5. **AI APIs**: OpenAI, Gemini, Anthropic, and Groq supported via Rust backend (`reqwest`).
6. **API Key Security**: Windows Credential Manager (DPAPI) via Rust `keyring`. Never store API keys in frontend code, source control, plain text files, or unencrypted SQLite fields.
7. **IPC**: Communication exclusively via Tauri Commands (`#[tauri::command]`) and Tauri Events (`app_handle.emit`). No local HTTP REST servers for frontend-backend communication.

---

## 2. Directory Navigation & Responsibilities

- `mypersonalai-ui/`: Tauri Rust container + React frontend application.
  - `src-tauri/`: Rust IPC commands, SQLite database management, Context Orchestrator, AI routing, sidecar runner, Windows Keyring integration.
  - `src/`: React UI components, state stores (Zustand), API hooks via `@tauri-apps/api/core`.
- `tools/`: Qdrant binaries.

---

## 4. Phase Verification Rules

Before marking any task or phase complete:
1. Ensure the code compiles cleanly (`npm run build` for frontend, `cargo check` for Rust).
2. Before declaring a phase complete, run the relevant tests and build and verify the actual runtime behavior.
3. Update relevant documentation if APIs or schemas change.
4. **Do not proceed to the next development phase without explicit approval.**


