# CrackIt AI 🎯

**CrackIt AI** is a high-performance, real-time desktop AI assistant and mock interview co-pilot engineered to help candidates conquer technical, system design, and behavioral job interviews with confidence.

Built on a native, privacy-first Rust & Tauri v2 architecture, CrackIt AI provides real-time screen & audio intelligence, interactive mock interview simulations, and local vector search—delivering instant, context-aware guidance with zero latency.

---

## ✨ Key Features

- 🎭 **Interactive Mock Interview Studio**: Practice real-time technical and behavioral interview scenarios with AI-driven questions, instant evaluation reports, and personalized feedback.
- 🎙️ **Real-Time Audio & Screen Intelligence**: Captures live audio (STT) and screen text (OCR) seamlessly to provide contextual hints and answers during interview preparation.
- 🖥️ **Stealth Desktop Overlay Window**: A sleek, customizable always-on-top assistant interface that stays accessible whenever you need quick answers.
- ⚡ **Local Vector Search (RAG)**: Employs a local `Qdrant` binary sidecar to index your notes, resume, and study materials for instant semantic retrieval.
- 🤖 **Multi-Provider AI Routing**: Native Rust streaming support for OpenAI, Google Gemini, Anthropic, and Groq APIs.
- 🔒 **Zero-Trust Key Security**: API keys are encrypted locally using Windows Credential Manager (DPAPI via Rust `keyring`)—never stored in plain text or browser storage.

---

## 🏗️ Architecture

CrackIt AI runs as a single, lightweight **Tauri v2** desktop application:

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS
- **Backend**: Native Rust (Tauri Commands & Event Streams)
- **Data Persistence**: Local SQLite (`rusqlite`) for structured chats & user profiles
- **Vector Storage**: Local `Qdrant` binary sidecar for RAG embeddings
- **Network & Streaming**: Asynchronous Rust IPC via `reqwest` & Tauri events

---

## 🚀 Getting Started

### Prerequisites
- [Node.js 18+](https://nodejs.org/)
- [Rust toolchain (`cargo`)](https://rustup.rs/)
- Local `Qdrant` binary sidecar in the `tools/` directory

### Running Locally
To start the application in development mode:

```powershell
cd mypersonalai-ui
npm run tauri dev
```

### Production Build
To build the optimized, standalone Windows executable (`.exe`):

```powershell
cd mypersonalai-ui
npm run tauri build
```

---

*CrackIt AI — Master your interviews with AI-powered desktop intelligence.*
