# CrackIt AI 🎯 — Technical Architecture & Implementation Blueprint

**CrackIt AI** is an enterprise-grade, privacy-first Windows desktop AI interview co-pilot and mock simulation assistant. It empowers candidates to conquer software engineering, distributed systems, system design, coding (DSA), and executive behavioral (STAR) interviews.

Built on a native **Tauri v2 + Rust + React 18 + Windows DPAPI** architecture, CrackIt AI provides sub-second live audio perception, screen OCR vision, stealth always-on-top HUD windowing, drag-and-drop RAG vector indexing, and real-time streaming guidance with zero latency.

---

## 💾 Instant Download & Installation (Windows 10 / 11)

| Package | Format | Direct Download Link |
| :--- | :--- | :--- |
| 🚀 **CrackIt AI Setup Installer** | Windows NSIS Setup (`.exe`) | [**⬇️ Download CrackIt AI Setup.exe**](https://github.com/Dheerajdvn/Crack-It-AI/raw/main/CrackIt%20AI%20Setup.exe) |

> [!TIP]
> **Quick Start**:
> 1. Download and run [**`CrackIt AI Setup.exe`**](https://github.com/Dheerajdvn/Crack-It-AI/raw/main/CrackIt%20AI%20Setup.exe).
> 2. Open the app and enter your preferred API key in **Credentials** (Google Gemini, Groq, OpenAI, or Anthropic).
> 3. Press **`Alt + I`** anytime to launch the Stealth HUD Co-Pilot!

---

## 📑 Table of Contents

1. [🏛️ High-Level System Architecture](#️-high-level-system-architecture)
2. [📂 Project Folder & Directory Structure](#-project-folder--directory-structure)
3. [🗄️ Database (DB) Design & Schema Blueprint](#️-database-db-design--schema-blueprint)
4. [🧠 Qdrant Vector Storage & Local RAG Pipeline](#-qdrant-vector-storage--local-rag-pipeline)
5. [🔄 End-to-End Execution & Data Flow](#-end-to-end-execution--data-flow)
6. [✨ Key Features & Capabilities](#-key-features--capabilities)
7. [🔑 API Keys Guide: How Many APIs Are Needed & Setup](#-api-keys-guide-how-many-apis-are-needed--setup)
8. [🚀 How to Setup, Run & Build](#-how-to-setup-run--build)
9. [🖥️ Stealth HUD Overlay & Screen-Sharing Protection](#️-stealth-hud-overlay--screen-sharing-protection)
10. [⌨️ Global Keyboard Shortcuts Matrix](#️-global-keyboard-shortcuts-matrix)
11. [🤖 Supported Frontier AI Models](#-supported-frontier-ai-models)
12. [🔒 Privacy & Zero-Trust Security](#-privacy--zero-trust-security)
13. [🛠️ Troubleshooting & FAQ](#️-troubleshooting--faq)

---

## 🏛️ High-Level System Architecture

CrackIt AI is architected as a native, single-executable application combining a React 18 frontend with a high-performance Rust core:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                       FRONTEND LAYER                                        │
│  React 18 + TypeScript + Vite + Tailwind CSS + Lucide Icons + Zustand State Management       │
│  ┌─────────────────────────┐  ┌──────────────────────────┐  ┌────────────────────────────┐  │
│  │ Main Workspace Window   │  │ Stealth HUD Overlay View │  │ Mock Interview Studio Track│  │
│  │ (Chats, STAR, Settings) │  │ (Always-on-top, Glass)   │  │ (Radar Rubrics, Voice TTS) │  │
│  └─────────────────────────┘  └──────────────────────────┘  └────────────────────────────┘  │
└──────────────────────────────────────────────┬──────────────────────────────────────────────┘
                                               │  Tauri v2 IPC (Commands & Stream Events)
┌──────────────────────────────────────────────▼──────────────────────────────────────────────┐
│                                   RUST CORE ENGINE (BACKEND)                                │
│                                                                                             │
│  ┌─────────────────────────────────┐  ┌──────────────────────────────────────────────────┐  │
│  │ 🎙️ Audio Capture Subsystem       │  │ 🖥️ Screen Vision & OCR Engine                    │  │
│  │ - WASAPI Loopback (Interviewer) │  │ - WinRT OCR / Windows GDI Screen Capture          │  │
│  │ - WASAPI Mic (Candidate Audio)  │  │ - RAII GdiCaptureGuard & WinRT Exception Isolation│  │
│  │ - Sub-100ms Whisper STT Stream  │  │ - Multi-Monitor Virtual Screen Matrix             │  │
│  └─────────────────────────────────┘  └──────────────────────────────────────────────────┘  │
│                                                                                             │
│  ┌─────────────────────────────────┐  ┌──────────────────────────────────────────────────┐  │
│  │ 🧠 Context Orchestrator         │  │ 🤖 Multi-Provider Frontier LLM Router            │  │
│  │ - STAR Experience Injection     │  │ - Google Gemini (gemini-3.7-flash, 3.1-pro)       │  │
│  │ - RAG Vector Matches Assembly   │  │ - Groq LPU (gpt-oss-120b, llama-3.3-70b)         │  │
│  │ - System Prompt Hardening       │  │ - Anthropic (claude-sonnet-4.6, opus-4.6)        │  │
│  │ - Dialogue Ring Buffer Merging  │  │ - OpenAI (gpt-5.4, gpt-4o, whisper-1)            │  │
│  └─────────────────────────────────┘  └──────────────────────────────────────────────────┘  │
│                                                                                             │
│  ┌─────────────────────────────────┐  ┌──────────────────────────────────────────────────┐  │
│  │ 🗄️ SQLite 3 Relational Storage  │  │ ⚡ Qdrant Local Vector Engine (Sidecar)          │  │
│  │ - Messages & Conversations      │  │ - Dynamic Runtime Port Allocation                │  │
│  │ - STAR Stories & Mock Reports   │  │ - 384-Dim Normalized Embeddings (Cosine Distance)│  │
│  │ - User Profile & RAG Docs       │  │ - Fast In-Memory Vector Similarity Search        │  │
│  └─────────────────────────────────┘  └──────────────────────────────────────────────────┘  │
│                                                                                             │
│  ┌─────────────────────────────────┐  ┌──────────────────────────────────────────────────┐  │
│  │ 🔒 Windows DPAPI Keyring        │  │ 🛡️ Window Display Affinity Manager               │  │
│  │ - Zero-plaintext API key crypto │  │ - SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPT)  │  │
│  │ - Local credential isolation    │  │ - Screen-share proof invisibility (Zoom/Teams)   │  │
│  └─────────────────────────────────┘  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📂 Project Folder & Directory Structure

```
F:\MyPersonalAI\
│
├── CrackIt AI.exe                 # 🚀 Standalone root release binary (Ready to run)
├── AGENTS.md                      # Subagent architectural rules & technical invariants
├── README.md                      # Comprehensive project blueprint & documentation
├── tools\
│   └── qdrant.exe                 # Local Qdrant vector database sidecar executable
│
└── mypersonalai-ui\               # Tauri v2 Desktop & Frontend Workspace
    │
    ├── package.json               # Frontend dependencies & build scripts
    ├── tsconfig.json              # TypeScript compilation rules
    ├── vite.config.ts             # Vite bundler configuration
    ├── index.html                 # Application HTML root mount
    ├── tailwind.config.js         # Tailwind CSS styling design tokens
    │
    ├── src-tauri\                 # 🦀 Native Rust Backend Container
    │   ├── Cargo.toml             # Rust dependencies (rusqlite, keyring, reqwest, tauri)
    │   ├── tauri.conf.json        # Tauri v2 window and security configurations
    │   ├── build.rs               # Tauri build hooks
    │   └── src\
    │       ├── main.rs            # Desktop application entry point
    │       ├── lib.rs             # Tauri runtime initialization, IPC commands & global hotkeys
    │       ├── ai_provider.rs     # Multi-provider LLM stream router (Gemini, Groq, Claude, OpenAI)
    │       ├── audio_capture.rs   # Low-latency WASAPI Loopback & Mic capture with VAD
    │       ├── commands.rs        # Tauri Command handlers exposing Rust APIs to React
    │       ├── context_orchestrator.rs # Stitches RAG, STAR stories & OCR context into LLM prompts
    │       ├── credential_store.rs# Windows DPAPI Keyring encryption for API keys
    │       ├── database.rs        # SQLite 3 schema initialization, migrations & queries
    │       ├── ocr_engine.rs      # Windows WinRT native OCR extraction
    │       ├── overlay_manager.rs # SetWindowDisplayAffinity screen-capture exclusion
    │       ├── port_picker.rs     # Dynamic runtime port allocator for Qdrant sidecar
    │       ├── process_manager.rs # Sidecar process supervisor (starts/kills qdrant.exe)
    │       ├── qdrant_client.rs   # Qdrant vector collections, embeddings & similarity search
    │       ├── screen_capture.rs  # Multi-monitor desktop GDI coordinate capture
    │       └── stt_engine.rs      # Sub-100ms Whisper STT engine with artifact filtering
    │
    └── src\                       # ⚛️ React 18 + TypeScript Frontend UI
        ├── App.tsx                # Main workspace shell (Sidebar, Router, Modals)
        ├── main.tsx               # React DOM root bootstrapping
        ├── index.css              # Global dark-mode glassmorphic theme styling
        ├── components\
        │   ├── OverlayView.tsx    # Floating stealth HUD co-pilot with hotkey listener
        │   ├── MockInterviewStudio.tsx # Real-time simulation studio with radar scorecards
        │   ├── ProfileSettingsModal.tsx# API credentials, STAR stories & drag-and-drop RAG
        │   ├── ChatInterface.tsx  # Frontier LLM conversation interface
        │   └── Sidebar.tsx        # Conversation navigation & mode switcher
        ├── services\
        │   └── backendApi.ts      # Typed `@tauri-apps/api/core` IPC wrapper functions
        └── types\
            └── index.ts           # TypeScript interfaces for DB models, audio status & RAG
```

---

## 🗄️ Database (DB) Design & Schema Blueprint

Relational data is managed exclusively by **SQLite 3 (`rusqlite`)** and stored at:  
`%LOCALAPPDATA%\com.crackit.desktop\crackit.db`

### Entity-Relationship Diagram

```
┌──────────────────┐          ┌──────────────────┐          ┌───────────────────────┐
│   user_profile   │          │  conversations   │          │ mock_interview_session│
├──────────────────┤          ├──────────────────┤          ├───────────────────────┤
│ id (PK)          │          │ id (PK)          │          │ id (PK)               │
│ category         │          │ title            │          │ title                 │
│ attribute_key    │          │ provider         │          │ target_role           │
│ attribute_value  │          │ model            │          │ track                 │
│ updated_at       │          │ updated_at       │          │ overall_score         │
└──────────────────┘          └────────┬─────────┘          │ radar_scores (json)   │
                                       │ 1:N                │ transcript_json       │
                              ┌────────▼─────────┐          └───────────────────────┘
                              │     messages     │
                              ├──────────────────┤          ┌───────────────────────┐
                              │ id (PK)          │          │     star_stories      │
                              │ conversation_id  │          ├───────────────────────┤
                              │ role             │          │ id (PK)               │
                              │ content          │          │ title                 │
                              │ token_count      │          │ leadership_principle  │
                              └──────────────────┘          │ situation, task       │
                                                            │ action, result        │
┌──────────────────┐          ┌──────────────────┐          │ key_learnings         │
│    documents     │ 1:N      │ document_chunks  │          └───────────────────────┘
├──────────────────┼─────────►├──────────────────┤
│ id (PK)          │          │ id (PK)          │
│ file_name        │          │ document_id (FK) │
│ file_type        │          │ chunk_index      │
│ file_hash (UQ)   │          │ content          │
│ chunk_count      │          │ qdrant_point_id  │
└──────────────────┘          └──────────────────┘
```

### Table Definitions & Purpose

1. **`user_profile`**: Stores candidate resume summaries, primary tech stacks, target job titles, and custom behavioral tone guidelines.
2. **`conversations` & `messages`**: Structured storage for technical chats, code queries, and problem-solving logs.
3. **`documents` & `document_chunks`**: Metadata and text chunks for ingested PDFs, DOCX, and architecture whitepapers.
4. **`star_stories`**: Structured matrix of behavioral stories (Situation, Task, Action, Result, Learnings) mapped to Amazon Leadership Principles, Google Googlyness, and engineering competencies.
5. **`mock_interview_sessions`**: Complete logs of AI mock interviews with radar rubric scores (Technical Depth, Communication, Structure, Trade-offs) and markdown feedback.
6. **`api_key_configs` & `system_settings`**: Active provider toggles and HUD display preferences.

---

## 🧠 Qdrant Vector Storage & Local RAG Pipeline

CrackIt AI integrates an embedded local **Qdrant vector engine** for instant semantic retrieval without external vector cloud costs.

```
┌────────────────────────────┐      ┌───────────────────────────┐      ┌───────────────────────────┐
│  Candidate Ingests Document│ ───► │ Semantic Chunking Engine  │ ───► │ Vector Embedding Model    │
│  (.pdf, .docx, .md, .txt)  │      │ (500 chars, 50 overlap)   │      │ (384-dim Normalized Float)│
└────────────────────────────┘      └───────────────────────────┘      └─────────────┬─────────────┘
                                                                                     │
┌────────────────────────────┐      ┌───────────────────────────┐                    │
│ Grounded LLM System Prompt │ ◄─── │ Top-K Cosine Similarity   │ ◄──────────────────┘
│ (Injected before question) │      │ Search in Qdrant Sidecar  │
└────────────────────────────┘      └───────────────────────────┘
```

### How the RAG Pipeline Works:
1. **Dynamic Sidecar Supervisor**: On application startup, `port_picker.rs` allocates an available dynamic port (e.g. `6333`+), and `process_manager.rs` launches `tools\qdrant.exe`.
2. **Collection Initialization**: `qdrant_client.rs` ensures collection `crackit_knowledge` exists configured with **Cosine distance** and **384-dimensional vectors**.
3. **Dual Embedding Mode**:
   - *With OpenAI Key*: Uses `text-embedding-3-small` (dimension 384) for state-of-the-art semantic precision.
   - *Offline / Zero-Key Fallback*: Uses high-entropy local 384-dimensional semantic bigram hash embeddings with L2 normalization.
4. **Context Injection**: During live assistance (`ask_overlay_assist`), the top matching document chunks and STAR stories are automatically combined by `context_orchestrator.rs` into the LLM system prompt.

---

## 🔄 End-to-End Execution & Data Flow

Here is what happens in milliseconds when an interviewer asks a question:

```
1. Interviewer speaks on Zoom / Teams
   └─► WASAPI Loopback captures audio buffer (audio_capture.rs)
2. Voice Activity Detection (VAD) confirms speech end (2.5s silence gate)
   └─► Raw PCM sent to Groq Whisper STT (stt_engine.rs) -> Text: "How do you handle hash collisions?"
3. Candidate presses Alt+Q or Auto-Assist triggers
   └─► context_orchestrator.rs gathers:
       ├── Profile Resume & Skills
       ├── Matching STAR Stories
       └── Screen OCR Snippets (CoderPad)
4. ai_provider.rs streams request to Gemini 3.7 / Groq LLaMA 3.3
   └─► IPC Event `overlay-stream-chunk` emits tokens to React HUD Overlay in real-time.
5. Candidate reads structured bullet points looking directly at webcam.
```

---

## ✨ Key Features & Capabilities

- 🎙️ **Dual-Stream Speech Diarization**: Captures interviewer audio (Loopback) and candidate speech (Mic) with Whisper STT.
- 🖥️ **Stealth HUD Overlay**: Hardware-excluded windowing (`WDA_EXCLUDEFROMCAPTURE`) invisible on Zoom/Teams/Meet.
- 🎭 **Mock Interview Studio**: Real-time AI simulations across System Design, DSA, and Behavioral with radar evaluations.
- 📁 **Drag & Drop RAG Knowledge**: Instant text extraction and vector indexing of PDFs, DOCX, Markdown, and JSON.
- ⚡ **Dynamic Model Discovery**: Auto-fetches all available active models for your API key.
- 🔒 **Zero-Trust Security**: Windows DPAPI encryption for API keys; 100% local SQLite storage.

---

## 🔑 API Keys Guide: How Many APIs Are Needed & Setup

You only need **1 or 2 API keys** to fully power CrackIt AI:

- **Minimum Required (1 Key)**: **Groq API Key** (Provides free, sub-100ms Whisper STT and 300+ tok/s chat).
- **Recommended Setup (2 Keys)**:
  1. **Groq API Key** (for Whisper STT `whisper-large-v3-turbo`).
  2. **Google Gemini API Key** (for frontier reasoning `gemini-3.7-flash` and screen vision).

| Provider | Role | Recommended Model | Free Key Link |
|---|---|---|---|
| **Groq** | 🎙️ Audio Transcription (STT) + 💬 Fast Chat | `whisper-large-v3-turbo` / `llama-3.3-70b-versatile` | [console.groq.com/keys](https://console.groq.com/keys) |
| **Google Gemini** | 💬 Chat Reasoning + 🖼️ Screen Vision OCR | `gemini-3.7-flash` / `gemini-3.1-pro` | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **Anthropic** | 🧠 Deep Architectural Thinking | `claude-sonnet-4.6` / `claude-opus-4.6` | [console.anthropic.com](https://console.anthropic.com/) |
| **OpenAI** | 💬 Chat & Reasoning | `gpt-5.4` / `gpt-4o` / `whisper-1` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |

### How to Configure API Keys:
1. Open CrackIt AI ➔ Click **Profile & Settings** (Settings icon in sidebar).
2. Under **API & Credentials**, paste your keys and click **Save & Test Connection**.
3. Keys are encrypted via Windows DPAPI into Windows Credential Manager.

---

## 🚀 How to Setup, Run & Build

### 1. Ready-to-Run Standalone Executable (Fastest)
Run the root application directly:
```
F:\MyPersonalAI\CrackIt AI.exe
```

### 2. Development Mode
```powershell
cd F:\MyPersonalAI\mypersonalai-ui
npm install
npm run tauri dev
```

### 3. Compiling from Source
```powershell
cd F:\MyPersonalAI\mypersonalai-ui
npm run build
cd src-tauri
cargo build --release
Copy-Item "target\release\CrackIt-AI.exe" "..\..\CrackIt AI.exe" -Force
```

---

## 🖥️ Stealth HUD Overlay & Screen-Sharing Protection

- **Window Display Affinity**: CrackIt AI applies `SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)`. Screen-sharing software (Zoom, Teams, Meet) captures the desktop wallpaper or code editor behind the HUD.
- **Cursor Protection**: Enforces standard `cursor: default` so the mouse cursor never turns into a pointer over invisible areas.
- **Zero Focus Loss**: Using hotkeys (**`Alt + Q`**, **`Alt + S`**) ensures your typing focus remains inside VS Code or CoderPad.

---

## ⌨️ Global Keyboard Shortcuts Matrix

| Hotkey | Action | Function |
|---|---|---|
| **`Alt + I`** | **Toggle Stealth HUD** | Shows or hides the floating HUD overlay window. |
| **`Alt + Q`** | **Quick Answer** | Generates the answer to the interviewer's question without mouse interaction. |
| **`Alt + S`** | **Solve Code from Screen** | Captures active screen OCR code and generates optimal algorithm & complexity analysis. |
| **`Alt + H`** | **Cycle Ghost Mode** | Cycles transparency: **Solid (100%)**, **Transparent Glass (78%)**, **Ghost (35%)**. |
| **`Alt + C`** | **Clear Output** | Clears the live transcript and answer viewport. |

---

## 🤖 Supported Frontier AI Models

### 💬 Chat & Reasoning Engines
- **Google Gemini**: `Gemini 3.7 Flash Medium (Default)`, `Gemini 3.6 Flash Medium`, `Gemini 3.5 Flash Medium`, `Gemini 3.1 Pro Low`.
- **Groq Cloud LPU**: `GPT-OSS 120B (Medium)`, `LLaMA 3.3 70B Versatile (300+ tok/s)`, `DeepSeek R1 Distill 70B`.
- **Anthropic Claude**: `Claude Sonnet 4.6 (Thinking)`, `Claude Opus 4.6 (Thinking)`, `Claude 3.5 Sonnet v2`.
- **OpenAI**: `GPT-5.4 Flagship`, `GPT-4o (Omni)`, `GPT-4o Mini`.

### 🎙️ Speech-to-Text Perception Engines
- **Groq Whisper**: `whisper-large-v3-turbo` (sub-100ms latency), `whisper-large-v3`, `distil-whisper-large-v3-en`.
- **OpenAI Whisper**: `whisper-1`.

---

## 🔒 Privacy & Zero-Trust Security

- **DPAPI Key Storage**: API keys are never stored in plaintext files, code, or localStorage.
- **Local Relational Storage**: All conversations, STAR stories, and profiles reside locally in SQLite (`crackit.db`).
- **Zero Network Exposure**: No open web ports or external telemetry.
- **Passive WASAPI**: Audio stream capture is strictly read-only.

---

## 🛠️ Troubleshooting & FAQ

### Q: Why is the HUD invisible when I share my screen?
> **A:** This is by design! Hardware capture exclusion (`WDA_EXCLUDEFROMCAPTURE`) is enabled by default. To make it visible for testing, click the **Stealth / Visible** toggle in the HUD header.

### Q: Why did Gemini return an HTTP 404 model error?
> **A:** Older models (e.g. `gemini-2.5-flash`) have been retired by Google. CrackIt AI automatically routes to active frontier models (`gemini-3.7-flash`, `gemini-3.6-flash`, `gemini-3.1-pro`).

### Q: How do I verify if Windows Native OCR Language Pack is installed?
> **A:** Open Administrator PowerShell and run:
> ```powershell
> Get-WindowsCapability -Online | Where-Object Name -like "*Language.OCR*en-US*"
> ```
> If `State` shows `NotPresent`, install it by running: `Add-WindowsCapability -Online -Name "Language.OCR~~~en-US~0.0.1.0"`.

### Q: How do I check application event logs in Windows Event Viewer?
> **A:** Open PowerShell and run:
> ```powershell
> Get-WinEvent -FilterHashtable @{LogName='Application'; Level=2} -MaxEvents 10 | Where-Object { $_.Message -like "*CrackIt*" } | Format-List TimeCreated, Message
> ```

---

*CrackIt AI — Master your technical & behavioral interviews with AI-powered desktop intelligence.*
