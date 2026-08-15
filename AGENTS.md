# Instructions for AI Coding Subagents: CrackIt AI

## 1. Project Mission & Invariants

You are working on **CrackIt AI**, a standalone local Windows desktop AI interview co-pilot and preparation assistant.

### Strict Architecture Invariants:
1. **Frontend**: Tauri v2 + React 18 + TypeScript + Vite + Tailwind CSS.
2. **Backend**: Pure Rust (running directly inside the Tauri container). NO Java sidecars.
3. **Data**: Local SQLite 3 (`rusqlite`) for relational data; local Qdrant binary (`qdrant.exe` sidecar) for vector storage.
4. **Dynamic Ports**: Qdrant MUST allocate dynamic free ports at runtime.
5. **AI APIs**: Google Gemini (`gemini-3.7-flash`, `gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-3.1-pro`), Groq (`gpt-oss-120b`, `llama-3.3-70b-versatile`), Anthropic (`claude-sonnet-4.6`, `claude-opus-4.6`), and OpenAI (`gpt-5.4`, `gpt-4o`) supported via Rust backend (`reqwest`).
6. **Speech-to-Text**: Whisper models (`whisper-large-v3-turbo`, `whisper-large-v3`, `distil-whisper-large-v3-en`, `whisper-1`).
7. **API Key Security**: Windows Credential Manager (DPAPI) via Rust `keyring`. Never store API keys in frontend code, source control, plain text files, or unencrypted SQLite fields.
8. **IPC**: Communication exclusively via Tauri Commands (`#[tauri::command]`) and Tauri Events (`app_handle.emit`). No local HTTP REST servers for frontend-backend communication.

---

## 2. Directory Navigation & Responsibilities

- `mypersonalai-ui/`: Tauri Rust container + React frontend application.
  - `src-tauri/`: Rust IPC commands, SQLite database management, Context Orchestrator, AI routing, sidecar runner, Windows Keyring integration.
  - `src/`: React UI components, state stores (Zustand), API hooks via `@tauri-apps/api/core`.
- `tools/`: Qdrant binaries.
- `CrackIt AI.exe`: Root standalone binary.

---

## 3. Phase Verification Rules

Before marking any task or phase complete:
1. Ensure the code compiles cleanly (`npm run build` for frontend, `cargo check` for Rust).
2. Run release build and ensure executable updates at root `F:\MyPersonalAI\CrackIt AI.exe`.
3. Update relevant documentation if APIs or schemas change.
4. Do not proceed to the next development phase without explicit approval.
