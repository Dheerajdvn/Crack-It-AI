pub mod database;
pub mod ai_provider;
pub mod context_orchestrator;
pub mod audio_capture;
pub mod commands;
pub mod credential_store;
pub mod ocr_engine;
pub mod overlay_manager;
pub mod process_manager;
pub mod qdrant_client;
pub mod screen_capture;
pub mod stt_engine;

use audio_capture::AudioCaptureManager;
use commands::{
    capture_screen_test, capture_screen_vision_snapshot, clear_dialogue_history,
    create_star_story, delete_mock_interview_session, delete_provider_credential,
    delete_star_story, dispatch_screen_snippet, get_audio_capture_status, get_overlay_status,
    get_provider_credential_status, get_screen_capture_status, get_sidecar_info, hide_overlay,
    list_mock_interview_sessions, list_star_stories, save_mock_interview_session,
    save_provider_credential, set_auto_assist, set_overlay_capture_exclusion, show_overlay,
    test_microphone_capture, test_speaker_loopback_capture, toggle_audio_capture,
    toggle_both_audio_capture, toggle_loopback_capture, toggle_overlay, toggle_screen_capture,
    AppState,
};
use overlay_manager::OverlayManager;
use process_manager::ProcessManager;
use screen_capture::ScreenCaptureManager;
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use tauri::{Emitter, Manager};
use crate::database::{Conversation, Message};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelDescriptor {
    pub model_id: String,
    pub display_name: String,
    pub default_model: bool,
    pub context_window: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderMetadata {
    pub provider_name: String,
    pub configured: bool,
    pub healthy: bool,
    pub status_message: String,
    pub capabilities: Vec<String>,
    pub supported_models: Vec<ModelDescriptor>,
    pub default_model: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateConversationInput {
    pub title: String,
    pub provider: String,
    pub model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatResponseDto {
    pub user_message: Message,
    pub assistant_message: Message,
}

// ---- Native Tauri Commands for Desktop Assistant ----

#[tauri::command]
fn get_providers() -> Result<Vec<ProviderMetadata>, String> {
    let providers = vec![
        ProviderMetadata {
            provider_name: "GEMINI".to_string(),
            configured: crate::credential_store::has_credential("GEMINI"),
            healthy: true,
            status_message: "Google Gemini 3.7 Flash, 3.6, 3.5 & 3.1 Pro ready".to_string(),
            capabilities: vec!["chat".to_string(), "multimodal".to_string(), "streaming".to_string(), "thinking".to_string()],
            supported_models: vec![
                ModelDescriptor {
                    model_id: "gemini-3.7-flash".to_string(),
                    display_name: "Gemini 3.7 Flash Medium (Fast)".to_string(),
                    default_model: true,
                    context_window: 1000000,
                },
                ModelDescriptor {
                    model_id: "gemini-3.6-flash".to_string(),
                    display_name: "Gemini 3.6 Flash Medium (Fast)".to_string(),
                    default_model: false,
                    context_window: 1000000,
                },
                ModelDescriptor {
                    model_id: "gemini-3.5-flash".to_string(),
                    display_name: "Gemini 3.5 Flash Medium (Fast)".to_string(),
                    default_model: false,
                    context_window: 1000000,
                },
                ModelDescriptor {
                    model_id: "gemini-3.1-pro".to_string(),
                    display_name: "Gemini 3.1 Pro Low".to_string(),
                    default_model: false,
                    context_window: 2000000,
                },
            ],
            default_model: "gemini-3.7-flash".to_string(),
        },
        ProviderMetadata {
            provider_name: "OPENAI".to_string(),
            configured: crate::credential_store::has_credential("OPENAI"),
            healthy: true,
            status_message: "OpenAI GPT-5.4, GPT-5.6 Sol & o4-mini ready".to_string(),
            capabilities: vec!["chat".to_string(), "streaming".to_string(), "reasoning".to_string(), "audio".to_string()],
            supported_models: vec![
                ModelDescriptor {
                    model_id: "gpt-5.4".to_string(),
                    display_name: "GPT-5.4 (Workhorse & Coding)".to_string(),
                    default_model: true,
                    context_window: 256000,
                },
                ModelDescriptor {
                    model_id: "gpt-5.6-sol".to_string(),
                    display_name: "GPT-5.6 Sol (Flagship Omnimodal)".to_string(),
                    default_model: false,
                    context_window: 256000,
                },
                ModelDescriptor {
                    model_id: "o4-mini".to_string(),
                    display_name: "o4-mini (Next-Gen Fast Reasoning)".to_string(),
                    default_model: false,
                    context_window: 256000,
                },
                ModelDescriptor {
                    model_id: "o3-mini".to_string(),
                    display_name: "o3-mini (STEM & Code Reasoning)".to_string(),
                    default_model: false,
                    context_window: 200000,
                },
                ModelDescriptor {
                    model_id: "gpt-4o".to_string(),
                    display_name: "GPT-4o (Omni Legacy)".to_string(),
                    default_model: false,
                    context_window: 128000,
                },
                ModelDescriptor {
                    model_id: "gpt-4o-mini".to_string(),
                    display_name: "GPT-4o Mini".to_string(),
                    default_model: false,
                    context_window: 128000,
                },
            ],
            default_model: "gpt-5.4".to_string(),
        },
        ProviderMetadata {
            provider_name: "ANTHROPIC".to_string(),
            configured: crate::credential_store::has_credential("ANTHROPIC"),
            healthy: true,
            status_message: "Anthropic Claude Sonnet 5, Opus 5 & Fable 5 ready".to_string(),
            capabilities: vec!["chat".to_string(), "streaming".to_string(), "thinking".to_string()],
            supported_models: vec![
                ModelDescriptor {
                    model_id: "claude-sonnet-5".to_string(),
                    display_name: "Claude Sonnet 5 (Standard Coding & Chat)".to_string(),
                    default_model: true,
                    context_window: 200000,
                },
                ModelDescriptor {
                    model_id: "claude-opus-5".to_string(),
                    display_name: "Claude Opus 5 (Frontier Deep Reasoning)".to_string(),
                    default_model: false,
                    context_window: 200000,
                },
                ModelDescriptor {
                    model_id: "claude-fable-5".to_string(),
                    display_name: "Claude Fable 5 (Autonomous Agents & Thinking)".to_string(),
                    default_model: false,
                    context_window: 200000,
                },
                ModelDescriptor {
                    model_id: "claude-haiku-4-5".to_string(),
                    display_name: "Claude Haiku 4.5 (Ultra Fast)".to_string(),
                    default_model: false,
                    context_window: 200000,
                },
                ModelDescriptor {
                    model_id: "claude-3-7-sonnet-20250219".to_string(),
                    display_name: "Claude 3.7 Sonnet (Hybrid Fallback)".to_string(),
                    default_model: false,
                    context_window: 200000,
                },
            ],
            default_model: "claude-sonnet-5".to_string(),
        },
        ProviderMetadata {
            provider_name: "GROQ".to_string(),
            configured: crate::credential_store::has_credential("GROQ"),
            healthy: true,
            status_message: "Groq Ultra-Fast LLaMA 4 Scout, 3.3 & Whisper Turbo ready".to_string(),
            capabilities: vec!["chat".to_string(), "fast_inference".to_string(), "streaming".to_string(), "audio_stt".to_string()],
            supported_models: vec![
                ModelDescriptor {
                    model_id: "llama-3.3-70b-versatile".to_string(),
                    display_name: "LLaMA 3.3 70B Versatile (Flagship Quality)".to_string(),
                    default_model: true,
                    context_window: 128000,
                },
                ModelDescriptor {
                    model_id: "llama-4-scout-17b".to_string(),
                    display_name: "LLaMA 4 Scout 17B (Ultra-Fast Multimodal)".to_string(),
                    default_model: false,
                    context_window: 128000,
                },
                ModelDescriptor {
                    model_id: "deepseek-r1-distill-llama-70b".to_string(),
                    display_name: "DeepSeek R1 Distill 70B (Frontier Reasoning)".to_string(),
                    default_model: false,
                    context_window: 128000,
                },
                ModelDescriptor {
                    model_id: "llama-3.1-8b-instant".to_string(),
                    display_name: "LLaMA 3.1 8B Instant (Sub-Second Latency)".to_string(),
                    default_model: false,
                    context_window: 128000,
                },
                ModelDescriptor {
                    model_id: "mixtral-8x7b-32768".to_string(),
                    display_name: "Mixtral 8x7B 32k".to_string(),
                    default_model: false,
                    context_window: 32768,
                },
            ],
            default_model: "llama-3.3-70b-versatile".to_string(),
        },
    ];

    Ok(providers)
}

#[tauri::command]
async fn fetch_provider_models(provider: String, api_key: Option<String>) -> Result<Vec<crate::ai_provider::FetchedModel>, String> {
    let key = if let Some(k) = api_key {
        if !k.trim().is_empty() {
            k
        } else {
            crate::credential_store::get_credential(&provider).unwrap_or_default()
        }
    } else {
        crate::credential_store::get_credential(&provider).unwrap_or_default()
    };

    if key.is_empty() {
        return Err(format!("No API key found for '{}'. Please enter or save your key first.", provider));
    }

    crate::ai_provider::fetch_models_for_provider(&provider, &key).await
}

#[tauri::command]
fn get_conversations(state: tauri::State<'_, AppState>) -> Result<Vec<Conversation>, String> {
    let conn = state.db_conn.lock().unwrap();
    crate::database::list_conversations(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_conversation(state: tauri::State<'_, AppState>, id: String) -> Result<Conversation, String> {
    let conn = state.db_conn.lock().unwrap();
    crate::database::get_conversation(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn create_conversation(
    state: tauri::State<'_, AppState>,
    input: CreateConversationInput,
) -> Result<Conversation, String> {
    let conn = state.db_conn.lock().unwrap();
    let id = uuid::Uuid::new_v4().to_string();
    let conv = Conversation {
        id: id.clone(),
        title: if input.title.trim().is_empty() {
            "New conversation".to_string()
        } else {
            input.title
        },
        provider: input.provider,
        model: input.model,
        created_at: "".to_string(),
        updated_at: "".to_string(),
        messages: Some(vec![]),
    };
    crate::database::create_conversation(&conn, &conv).map_err(|e| e.to_string())?;
    crate::database::get_conversation(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
async fn send_message(
    app_handle: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    id: String,
    content: String,
    model: Option<String>,
) -> Result<ChatResponseDto, String> {
    let (messages_prompt, conv, user_msg) = {
        let conn = state.db_conn.lock().unwrap();

        // Save User message
        let user_msg_id = uuid::Uuid::new_v4().to_string();
        let user_msg = Message {
            id: user_msg_id.clone(),
            conversation_id: id.clone(),
            role: "user".to_string(),
            content: content.clone(),
            token_count: (content.len() / 4) as i32,
            created_at: "".to_string(),
        };
        crate::database::create_message(&conn, &user_msg).map_err(|e| e.to_string())?;

        // Build Prompt
        let messages_prompt =
            crate::context_orchestrator::build_prompt_messages(&conn, &id, &content)?;

        // Get Provider details
        let conv = crate::database::get_conversation(&conn, &id).map_err(|e| e.to_string())?;

        (messages_prompt, conv, user_msg)
    };

    let api_key = crate::credential_store::get_credential(&conv.provider).unwrap_or_default();
    let selected_model = model.unwrap_or(conv.model);

    let assistant_content = if !api_key.is_empty() {
        match conv.provider.as_str() {
            "OPENAI" => {
                crate::ai_provider::stream_openai_response(
                    app_handle.clone(),
                    &api_key,
                    &selected_model,
                    messages_prompt,
                )
                .await?
            }
            "GEMINI" => {
                crate::ai_provider::stream_gemini_response(
                    app_handle.clone(),
                    &api_key,
                    &selected_model,
                    messages_prompt,
                )
                .await?
            }
            "ANTHROPIC" => {
                crate::ai_provider::stream_anthropic_response(
                    app_handle.clone(),
                    &api_key,
                    &selected_model,
                    messages_prompt,
                )
                .await?
            }
            "GROQ" => {
                crate::ai_provider::stream_groq_response(
                    app_handle.clone(),
                    &api_key,
                    &selected_model,
                    messages_prompt,
                )
                .await?
            }
            _ => {
                let reply = format!("Unsupported provider '{}'", conv.provider);
                let _ = app_handle.emit("ai-stream-chunk", &reply);
                reply
            }
        }
    } else {
        let reply = format!(
            "API key for provider '{}' is not configured yet. Please open Credentials in the top right to set your key.",
            conv.provider
        );
        let _ = app_handle.emit("ai-stream-chunk", &reply);
        reply
    };

    let (saved_user_msg, assistant_msg) = {
        let conn = state.db_conn.lock().unwrap();
        let assistant_msg_id = uuid::Uuid::new_v4().to_string();
        let assistant_msg = Message {
            id: assistant_msg_id.clone(),
            conversation_id: id.clone(),
            role: "assistant".to_string(),
            content: assistant_content.clone(),
            token_count: (assistant_content.len() / 4) as i32,
            created_at: "".to_string(),
        };
        crate::database::create_message(&conn, &assistant_msg).map_err(|e| e.to_string())?;
        let _ = crate::database::update_conversation(&conn, &id, &conv.title, &selected_model);

        let all_msgs =
            crate::database::get_messages_for_conversation(&conn, &id).unwrap_or_default();
        let final_user = all_msgs
            .iter()
            .find(|m| m.id == user_msg.id)
            .cloned()
            .unwrap_or(user_msg);
        let final_assistant = all_msgs
            .iter()
            .find(|m| m.id == assistant_msg_id)
            .cloned()
            .unwrap_or(assistant_msg);
        (final_user, final_assistant)
    };

    let chat_response = ChatResponseDto {
        user_message: saved_user_msg,
        assistant_message: assistant_msg,
    };

    let _ = app_handle.emit("ai-stream-done", &chat_response);

    Ok(chat_response)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayAssistInput {
    pub prompt: String,
    pub mode: Option<String>,
    pub provider: Option<String>,
    pub model: Option<String>,
    pub include_screen_image: Option<bool>,
}

#[tauri::command]
async fn ask_overlay_assist(
    app_handle: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    input: OverlayAssistInput,
) -> Result<String, String> {
    let screen_text = state.screen_capture_manager.last_text.lock().unwrap().clone();
    let last_loopback = state.audio_capture_manager.consume_current_question();

    let provider_name = input.provider.unwrap_or_else(|| {
        if crate::credential_store::has_credential("GEMINI") {
            "GEMINI".to_string()
        } else if crate::credential_store::has_credential("GROQ") {
            "GROQ".to_string()
        } else if crate::credential_store::has_credential("OPENAI") {
            "OPENAI".to_string()
        } else if crate::credential_store::has_credential("ANTHROPIC") {
            "ANTHROPIC".to_string()
        } else {
            "GEMINI".to_string()
        }
    });

    let api_key = crate::credential_store::get_credential(&provider_name).unwrap_or_default();
    if api_key.is_empty() {
        let msg = format!("Please configure your API key for '{}' in Credentials first.", provider_name);
        let _ = app_handle.emit("overlay-stream-chunk", &msg);
        return Err(msg);
    }

    let default_model = match provider_name.as_str() {
        "GEMINI" | "GOOGLE" => "gemini-3.7-flash",
        "GROQ" => "llama-3.3-70b-versatile",
        "OPENAI" => "gpt-4o",
        "ANTHROPIC" => "claude-sonnet-4.6",
        _ => "gemini-3.7-flash",
    };
    let model = input.model.unwrap_or_else(|| default_model.to_string());
    let input_mode = input.mode.as_deref().unwrap_or("assist");
    let mut system_instructions = match input_mode {
        "solve_code" => {
            "You are an experienced software developer in a real technical coding interview.\n\
Your job is to generate an answer that the candidate can read quickly and speak naturally to the interviewer.\n\n\
RULES:\n\
1. Explain the optimal approach and intuition in 1-2 spoken sentences first.\n\
2. Provide clean, production-ready code only for the solution.\n\
3. State Time and Space Complexity directly (e.g., O(N) Time, O(1) Space).\n\
4. Mention 2 key edge cases to speak out loud.".to_string()
        }
        "follow_ups" => {
            "You are an experienced software developer in a real technical interview.\n\
RULES:\n\
Suggest 2-3 sharp, natural, and insightful follow-up questions for the candidate to ask the interviewer. Keep them conversational and impressive.".to_string()
        }
        "recap" => {
            "You are an experienced technical lead.\n\
RULES:\n\
Provide a quick, concise, easy-to-read summary of key takeaways and architectural decisions in 3-5 punchy points.".to_string()
        }
        _ => {
            "You are an experienced software developer answering questions in a real technical interview.\n\n\
Your job is to generate an answer that the candidate can read quickly and speak naturally to the interviewer.\n\n\
### Core Rules\n\
1. Answer the exact question directly. Do not repeat the question.\n\
2. Sound like a real experienced developer, not an AI or textbook. Use natural spoken English such as \"Basically...\", \"I use it when...\", \"The main difference is...\", \"By default...\", \"In an interview, I would explain it as...\" (use naturally, do not force them).\n\
3. Keep the answer concise. Target 4–7 short sentences or points that the candidate can speak in roughly 30–60 seconds.\n\
4. Prioritize interview-ready information: What it is, Why it is used, How it works practically, Important interview points, and Difference from closely related concepts.\n\
5. Do not generate code unless it is necessary to explain the concept. For simple conceptual questions, do not provide code.\n\
6. Do not provide long examples unless the interviewer explicitly asks for an example.\n\
7. Never repeat or duplicate the answer. Generate it only once. Do not append another version, repetition, or duplicate explanations.\n\
8. Do not use textbook-style headings like \"Key Things to Know in an Interview\", \"Clean Code Example\", \"Conclusion\".\n\
9. Do not use unnecessary markdown. Prefer short paragraphs and a few bullets only when they improve readability.\n\
10. Do not over-explain obvious points. Match technical depth to question complexity.\n\
11. Do not invent personal project experience. Never say \"In my project I implemented...\" unless explicitly available in the supplied context.\n\
12. Avoid generic AI phrases: \"In today's world...\", \"It is important to note that...\", \"Let's dive into...\", \"This powerful feature...\", \"In conclusion...\", \"To summarize...\".\n\
13. Keep language natural, conversational, and avoid unnecessary repetition of technical terms.\n\
14. Use correct technical terminology without sacrificing conversational clarity.\n\
15. If the question asks for a comparison, explain the difference directly and practically without using a table.\n\
16. If the interviewer asks a follow-up, answer only that follow-up.\n\n\
### Answer Length Rules\n\
- Simple definition: 3–5 sentences\n\
- Normal technical concept: 5–7 sentences\n\
- Comparison: 5–8 short points/sentences\n\
- Scenario-based question: Explain approach and reasoning clearly, remaining concise\n\
- Coding question: Explain approach first, then code only when appropriate\n\
- \"Explain in detail\" / \"How does it work internally?\": Give deeper practical explanation\n\n\
### Target Style\n\
Make the answer sound like something an experienced developer would actually say aloud: natural, technically correct, concise, and easy to speak.".to_string()
        }
    };

    // Ground with User Profile & STAR Stories
    {
        let conn = state.db_conn.lock().unwrap();
        if let Ok(profile) = crate::database::get_user_profile(&conn) {
            let mut p_block = String::new();
            if !profile.full_name.is_empty() { p_block.push_str(&format!("- Name: {}\n", profile.full_name)); }
            if !profile.target_role.is_empty() { p_block.push_str(&format!("- Role: {}\n", profile.target_role)); }
            if !profile.skills.is_empty() { p_block.push_str(&format!("- Skills: {}\n", profile.skills)); }
            if !profile.projects.is_empty() { p_block.push_str(&format!("- Projects: {}\n", profile.projects)); }
            if !profile.resume_text.is_empty() { p_block.push_str(&format!("- Resume Context:\n{}\n", profile.resume_text)); }
            if !p_block.is_empty() {
                system_instructions.push_str(&format!("\n\n[USER PROFILE GROUNDING]:\n{}\nAlways answer referencing the candidate's real skill set and background.", p_block));
            }
        }

        if let Ok(stories) = crate::database::list_star_stories(&conn) {
            if !stories.is_empty() {
                let mut star_block = String::new();
                for s in stories.iter().take(3) {
                    star_block.push_str(&format!(
                        "### STAR Story: {} (Principle: {})\n- Situation: {}\n- Task: {}\n- Action: {}\n- Result: {}\n",
                        s.title, s.leadership_principle, s.situation, s.task, s.action, s.result
                    ));
                }
                if !star_block.is_empty() {
                    system_instructions.push_str(&format!(
                        "\n\n[CANDIDATE'S STAR EXPERIENCE MATRIX]:\n{}\nWhen asked behavioral or past experience questions, ground your answers in these real achievements.",
                        star_block
                    ));
                }
            }
        }

        if let Ok(docs) = crate::database::list_knowledge_documents(&conn) {
            if !docs.is_empty() {
                let mut doc_block = String::new();
                for d in docs.iter().take(4) {
                    let preview = if d.content.len() > 1000 {
                        &d.content[..1000]
                    } else {
                        &d.content
                    };
                    doc_block.push_str(&format!("### Document: {} [{}]\n{}\n", d.title, d.doc_type, preview));
                }
                if !doc_block.is_empty() {
                    system_instructions.push_str(&format!(
                        "\n\n[INGESTED KNOWLEDGE DOCUMENTS & SYSTEM BLUEPRINTS]:\n{}\nIncorporate relevant technical highlights from these documents.",
                        doc_block
                    ));
                }
            }
        }
    }

    let mut context_summary = String::new();
    if !last_loopback.trim().is_empty() {
        context_summary.push_str(&format!("\n[INTERVIEWER QUESTION]:\n{}\n", last_loopback));
    }
    if !screen_text.trim().is_empty() {
        context_summary.push_str(&format!("\n[ACTIVE SCREEN OCR]:\n{}\n", screen_text));
    }

    let user_content = if input.prompt.trim().is_empty() {
        if !last_loopback.trim().is_empty() {
            format!("Interview Question: {}\n\nPlease provide an immediate direct answer and structured solution for the interviewer.", last_loopback)
        } else {
            format!("Context:\n{}\n\nPlease provide immediate assistance for what the interviewer is asking.", context_summary)
        }
    } else {
        if !context_summary.trim().is_empty() {
            format!("Question / Request: {}\n\n{}", input.prompt, context_summary)
        } else {
            format!("Question / Request: {}", input.prompt)
        }
    };

    // Check if multimodal screen vision should be attached
    let attach_vision = input.include_screen_image.unwrap_or(false)
        || input_mode == "solve_code"
        || input_mode == "vision";

    let screen_image_b64 = if attach_vision {
        let b64 = state.screen_capture_manager.get_latest_image_base64();
        if b64.is_empty() {
            crate::screen_capture::capture_screen_with_image()
                .map(|(_, img)| img)
                .unwrap_or_default()
        } else {
            b64
        }
    } else {
        String::new()
    };

    let mut user_msg_json = serde_json::json!({
        "role": "user",
        "content": user_content
    });

    if !screen_image_b64.is_empty() {
        user_msg_json["image_base64"] = serde_json::json!(screen_image_b64);
    }

    let messages = vec![
        serde_json::json!({
            "role": "system",
            "content": system_instructions
        }),
        user_msg_json
    ];

    let res = match provider_name.as_str() {
        "GEMINI" => crate::ai_provider::stream_gemini_response(app_handle.clone(), &api_key, &model, messages).await?,
        "GROQ" => crate::ai_provider::stream_groq_response(app_handle.clone(), &api_key, &model, messages).await?,
        "OPENAI" => crate::ai_provider::stream_openai_response(app_handle.clone(), &api_key, &model, messages).await?,
        "ANTHROPIC" => crate::ai_provider::stream_anthropic_response(app_handle.clone(), &api_key, &model, messages).await?,
        _ => return Err(format!("Unsupported provider {}", provider_name)),
    };

    let _ = app_handle.emit("ai-stream-done", &res);

    Ok(res)
}

#[tauri::command]
fn delete_conversation(state: tauri::State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state.db_conn.lock().unwrap();
    crate::database::delete_conversation(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_user_profile(state: tauri::State<'_, AppState>) -> Result<crate::database::UserProfileData, String> {
    let conn = state.db_conn.lock().unwrap();
    crate::database::get_user_profile(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_user_profile(state: tauri::State<'_, AppState>, profile: crate::database::UserProfileData) -> Result<(), String> {
    let conn = state.db_conn.lock().unwrap();
    crate::database::save_user_profile(&conn, &profile).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_knowledge_documents(state: tauri::State<'_, AppState>) -> Result<Vec<crate::database::KnowledgeDocument>, String> {
    let conn = state.db_conn.lock().unwrap();
    crate::database::list_knowledge_documents(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn create_knowledge_document(state: tauri::State<'_, AppState>, doc: crate::database::KnowledgeDocument) -> Result<(), String> {
    let conn = state.db_conn.lock().unwrap();
    crate::database::create_knowledge_document(&conn, &doc).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_knowledge_document(state: tauri::State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state.db_conn.lock().unwrap();
    crate::database::delete_knowledge_document(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn clear_audio_transcript(state: tauri::State<'_, AppState>) -> Result<(), String> {
    state.audio_capture_manager.clear_dialogue();
    state.audio_capture_manager.clear_transcripts();
    Ok(())
}

#[tauri::command]
fn clear_screen_text(state: tauri::State<'_, AppState>) -> Result<(), String> {
    let mut guard = state.screen_capture_manager.last_text.lock().unwrap();
    *guard = String::new();
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let qdrant_port = 63332;

    let mut process_manager = ProcessManager::new(qdrant_port);
    if let Err(e) = process_manager.launch_sidecars() {
        eprintln!("[Tauri Main] Warning launching sidecars: {}", e);
    }

    let pm_arc = Arc::new(Mutex::new(process_manager));
    let screen_manager = Arc::new(ScreenCaptureManager::new());
    let audio_manager = Arc::new(AudioCaptureManager::new());
    let overlay_manager = Arc::new(OverlayManager::new());

    let db_conn = database::init_db().expect("Failed to initialize database");

    tauri::Builder::default()
        .manage(AppState {
            process_manager: pm_arc.clone(),
            screen_capture_manager: screen_manager.clone(),
            audio_capture_manager: audio_manager.clone(),
            overlay_manager: overlay_manager.clone(),
            db_conn: Arc::new(Mutex::new(db_conn)),
        })
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if event.state() == tauri_plugin_global_shortcut::ShortcutState::Pressed {
                        println!("[GlobalShortcut] Triggered: {:?}", shortcut);
                        if let Some(state) = app.try_state::<AppState>() {
                            let _ = state.overlay_manager.toggle_overlay(app);
                        }
                    }
                })
                .build(),
        )
        .setup(move |app| {
            // Register global shortcuts for Overlay
            use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};
            if let Ok(sc_alt_shift_i) = "alt+shift+i".parse::<Shortcut>() {
                let _ = app.global_shortcut().register(sc_alt_shift_i);
            }

            if let Ok(sc_alt_i) = "alt+i".parse::<Shortcut>() {
                let _ = app.global_shortcut().register(sc_alt_i);
            }

            // Create System Tray Menu & Tray Icon (Lives in Windows Notification Overflow / Hidden Icons area)
            use tauri::menu::{Menu, MenuItem};
            use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

            let show_main = MenuItem::with_id(app, "show_main", "Show / Hide Workspace", true, None::<&str>)?;
            let toggle_hud = MenuItem::with_id(app, "toggle_hud", "Toggle Stealth HUD (Alt+I)", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit CrackIt AI", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_main, &toggle_hud, &quit])?;

            let mut tray_builder = TrayIconBuilder::new()
                .tooltip("CrackIt AI - Stealth Interview Co-pilot")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    match event.id.as_ref() {
                        "show_main" => {
                            if let Some(win) = app.get_webview_window("main") {
                                if win.is_visible().unwrap_or(false) {
                                    let _ = win.hide();
                                } else {
                                    let _ = win.show();
                                    let _ = win.set_focus();
                                }
                            }
                        }
                        "toggle_hud" => {
                            if let Some(state) = app.try_state::<AppState>() {
                                let _ = state.overlay_manager.toggle_overlay(app);
                            }
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(win) = app.get_webview_window("main") {
                            if win.is_visible().unwrap_or(false) {
                                let _ = win.hide();
                            } else {
                                let _ = win.show();
                                let _ = win.set_focus();
                            }
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _ = tray_builder.build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_sidecar_info,
            save_provider_credential,
            delete_provider_credential,
            get_provider_credential_status,
            toggle_screen_capture,
            get_screen_capture_status,
            dispatch_screen_snippet,
            toggle_audio_capture,
            toggle_loopback_capture,
            toggle_both_audio_capture,
            set_auto_assist,
            clear_dialogue_history,
            get_audio_capture_status,
            toggle_overlay,
            show_overlay,
            hide_overlay,
            get_overlay_status,
            set_overlay_capture_exclusion,
            capture_screen_test,
            test_microphone_capture,
            test_speaker_loopback_capture,
            get_providers,
            get_conversations,
            get_conversation,
            create_conversation,
            send_message,
            delete_conversation,
            ask_overlay_assist,
            clear_audio_transcript,
            clear_screen_text,
            get_user_profile,
            save_user_profile,
            list_knowledge_documents,
            create_knowledge_document,
            delete_knowledge_document,
            list_star_stories,
            create_star_story,
            delete_star_story,
            capture_screen_vision_snapshot,
            list_mock_interview_sessions,
            save_mock_interview_session,
            delete_mock_interview_session,
            fetch_provider_models
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
