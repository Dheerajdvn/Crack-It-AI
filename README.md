# MyPersonalAI

MyPersonalAI is a lightning-fast, native desktop AI assistant built completely on a modern Rust stack. It is designed to capture and index screen and audio context seamlessly and answer questions with ultra-low latency.

## Architecture

After a massive rewrite, the application consists of a single **Tauri** desktop container:

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS
- **Backend**: Native Rust (Tauri commands)
- **Data Persistence**: Embedded SQLite (`rusqlite`) for structured data, saving all conversations and API credentials natively without heavy web servers.
- **Vector Search**: `Qdrant` running as a lightweight local binary sidecar.
- **AI Integration**: Native streaming to OpenAI, Anthropic, Gemini, and Groq via Rust `reqwest` and Tauri IPC events.
- **Security**: Local Windows Credential Manager integration for securely storing API keys.

## Getting Started

### Prerequisites
- Node.js 18+
- Rust toolchain (`cargo`)
- Qdrant sidecar binary in the `tools/` directory.

### Running Locally
To launch the application instantly in development mode:

```powershell
cd mypersonalai-ui
npm run tauri dev
```

### Production Build
To create the standalone, optimized executable `.exe` file:

```powershell
cd mypersonalai-ui
npm run tauri build
```

---
*MyPersonalAI - Built for instant startup and zero boilerplate.*
