use eventsource_stream::Eventsource;
use futures::StreamExt;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::AppHandle;
use tauri::Emitter;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FetchedModel {
    pub id: String,
    pub name: String,
    pub description: String,
}

pub async fn fetch_models_for_provider(provider: &str, api_key: &str) -> Result<Vec<FetchedModel>, String> {
    let client = Client::builder()
        .connect_timeout(std::time::Duration::from_secs(10))
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .unwrap_or_else(|_| Client::new());
    let norm = provider.trim().to_uppercase();

    match norm.as_str() {
        "GEMINI" | "GOOGLE" => {
            let url = "https://generativelanguage.googleapis.com/v1beta/models";
            let res = client
                .get(url)
                .header("x-goog-api-key", api_key.trim())
                .send()
                .await
                .map_err(|e| format!("Gemini API network error: {}", e))?;

            if !res.status().is_success() {
                let status = res.status();
                let err = res.text().await.unwrap_or_default();
                return Err(format!("Gemini API Error (HTTP {}): {}", status, err));
            }

            let data: Value = res.json().await.map_err(|e| format!("JSON parse error: {}", e))?;
            let mut list = Vec::new();
            if let Some(models) = data.get("models").and_then(|m| m.as_array()) {
                for m in models {
                    if let Some(name_raw) = m.get("name").and_then(|n| n.as_str()) {
                        let id = name_raw.strip_prefix("models/").unwrap_or(name_raw).to_string();
                        let supported_methods = m.get("supportedGenerationMethods").and_then(|s| s.as_array());
                        let supports_generate = supported_methods.map_or(true, |methods| {
                            methods.iter().any(|v| v.as_str() == Some("generateContent"))
                        });
                        if supports_generate && (id.starts_with("gemini-") || id.starts_with("learnlm")) {
                            let display_name = m.get("displayName").and_then(|d| d.as_str()).unwrap_or(&id).to_string();
                            let description = m.get("description").and_then(|d| d.as_str()).unwrap_or("").to_string();
                            list.push(FetchedModel {
                                id,
                                name: display_name,
                                description,
                            });
                        }
                    }
                }
            }
            if list.is_empty() {
                // Fallback default list
                return Ok(vec![
                    FetchedModel { id: "gemini-3.7-flash".to_string(), name: "Gemini 3.7 Flash Medium".to_string(), description: "Flagship multimodal vision & reasoning (Recommended)".to_string() },
                    FetchedModel { id: "gemini-3.6-flash".to_string(), name: "Gemini 3.6 Flash Medium".to_string(), description: "High-performance fast agentic inference".to_string() },
                    FetchedModel { id: "gemini-3.5-flash".to_string(), name: "Gemini 3.5 Flash Medium".to_string(), description: "Sustained reasoning & coding tasks".to_string() },
                    FetchedModel { id: "gemini-3.1-pro".to_string(), name: "Gemini 3.1 Pro Low".to_string(), description: "Frontier reasoning & system design".to_string() },
                ]);
            }
            Ok(list)
        }
        "GROQ" => {
            let res = client
                .get("https://api.groq.com/openai/v1/models")
                .bearer_auth(api_key.trim())
                .send()
                .await
                .map_err(|e| format!("Groq API network error: {}", e))?;

            if !res.status().is_success() {
                let status = res.status();
                let err = res.text().await.unwrap_or_default();
                return Err(format!("Groq API Error (HTTP {}): {}", status, err));
            }

            let data: Value = res.json().await.map_err(|e| format!("JSON parse error: {}", e))?;
            let mut list = Vec::new();
            if let Some(models) = data.get("data").and_then(|m| m.as_array()) {
                for m in models {
                    if let Some(id) = m.get("id").and_then(|i| i.as_str()) {
                        let is_active = m.get("active").and_then(|a| a.as_bool()).unwrap_or(true);
                        if is_active {
                            list.push(FetchedModel {
                                id: id.to_string(),
                                name: id.to_string(),
                                description: format!("Groq LPU accelerated inference ({})", id),
                            });
                        }
                    }
                }
            }
            Ok(list)
        }
        "OPENAI" => {
            let res = client
                .get("https://api.openai.com/v1/models")
                .bearer_auth(api_key.trim())
                .send()
                .await
                .map_err(|e| format!("OpenAI API network error: {}", e))?;

            if !res.status().is_success() {
                let status = res.status();
                let err = res.text().await.unwrap_or_default();
                return Err(format!("OpenAI API Error (HTTP {}): {}", status, err));
            }

            let data: Value = res.json().await.map_err(|e| format!("JSON parse error: {}", e))?;
            let mut list = Vec::new();
            if let Some(models) = data.get("data").and_then(|m| m.as_array()) {
                for m in models {
                    if let Some(id) = m.get("id").and_then(|i| i.as_str()) {
                        if id.starts_with("gpt-") || id.starts_with("o1") || id.starts_with("o3") || id.starts_with("o4") || id.starts_with("chatgpt") {
                            list.push(FetchedModel {
                                id: id.to_string(),
                                name: id.to_string(),
                                description: format!("OpenAI model ({})", id),
                            });
                        }
                    }
                }
            }
            // Sort gpt-4o / gpt-5 to the top
            list.sort_by(|a, b| b.id.cmp(&a.id));
            Ok(list)
        }
        "ANTHROPIC" | "CLAUDE" => {
            Ok(vec![
                FetchedModel {
                    id: "claude-sonnet-4.6".to_string(),
                    name: "Claude Sonnet 4.6 (Thinking)".to_string(),
                    description: "Top-tier software architecture and nuanced reasoning".to_string(),
                },
                FetchedModel {
                    id: "claude-opus-4.6".to_string(),
                    name: "Claude Opus 4.6 (Thinking)".to_string(),
                    description: "Frontier reasoning & complex coding".to_string(),
                },
                FetchedModel {
                    id: "claude-3-5-sonnet-20241022".to_string(),
                    name: "Claude 3.5 Sonnet v2".to_string(),
                    description: "Precision code generation & writing".to_string(),
                },
                FetchedModel {
                    id: "claude-3-5-haiku-20241022".to_string(),
                    name: "Claude 3.5 Haiku".to_string(),
                    description: "Ultra-fast responsive assistance".to_string(),
                },
            ])
        }
        _ => Err(format!("Unsupported provider for fetching models: {}", provider)),
    }
}

pub fn normalize_gemini_model(model: &str) -> String {
    let clean = model.trim().to_lowercase();
    match clean.as_str() {
        "gemini-3.7-flash" | "gemini-3.6-flash" | "gemini-3.5-flash" | "gemini-3.1-pro" => clean,
        "gemini-2.5-flash" | "gemini-1.5-flash" | "gemini-flash" | "gemini-flash-latest" => "gemini-3.7-flash".to_string(),
        "gemini-2.5-pro" | "gemini-1.5-pro" | "gemini-pro" | "gemini-pro-latest" => "gemini-3.1-pro".to_string(),
        m if m.starts_with("gemini-") || m.starts_with("learnlm") => clean, // Pass through valid Gemini model IDs
        m if m.contains("pro") => "gemini-3.1-pro".to_string(),
        _ => "gemini-3.7-flash".to_string(),
    }
}

pub fn normalize_openai_model(model: &str) -> String {
    let clean = model.trim().to_lowercase();
    match clean.as_str() {
        "gpt-5.4" | "gpt-5.6-sol" | "gpt-4o" | "gpt-4o-mini" | "o4-mini" | "o3-mini" => clean,
        m if m.starts_with("gpt-") || m.starts_with("o1") || m.starts_with("o3") || m.starts_with("o4") || m.starts_with("chatgpt") => clean,
        _ => "gpt-4o".to_string(),
    }
}

pub fn normalize_anthropic_model(model: &str) -> String {
    let clean = model.trim().to_lowercase();
    match clean.as_str() {
        "claude-sonnet-5" | "claude-opus-5" | "claude-fable-5" | "claude-haiku-4-5"
        | "claude-sonnet-4.6" | "claude-opus-4.6"
        | "claude-3-7-sonnet-20250219" | "claude-3-5-sonnet-20241022" | "claude-3-5-haiku-20241022" => clean,
        m if m.starts_with("claude-") => clean, // Pass through valid Claude model IDs
        _ => "claude-sonnet-5".to_string(),
    }
}

pub fn normalize_groq_model(model: &str) -> String {
    let clean = model.trim().to_lowercase();
    match clean.as_str() {
        "gpt-oss-120b" | "llama-3.3-70b-versatile" | "llama-4-scout-17b"
        | "deepseek-r1-distill-llama-70b" | "llama-3.1-8b-instant" | "mixtral-8x7b-32768" => clean,
        m if m.starts_with("llama-") || m.starts_with("mixtral-") || m.starts_with("deepseek-") || m.starts_with("whisper-") => clean,
        _ => "llama-3.3-70b-versatile".to_string(),
    }
}

pub async fn stream_openai_response(
    app_handle: AppHandle,
    api_key: &str,
    model: &str,
    messages: Vec<Value>,
    event_name: &str,
) -> Result<String, String> {
    let client = Client::builder()
        .connect_timeout(std::time::Duration::from_secs(10))
        .build()
        .unwrap_or_else(|_| Client::new());
    let valid_model = normalize_openai_model(model);

    // Map messages with multimodal vision support
    let mut formatted_messages = Vec::new();
    for msg in messages {
        let role = msg.get("role").and_then(|r| r.as_str()).unwrap_or("user");
        let text = msg.get("content").and_then(|c| c.as_str()).unwrap_or("");
        let image_b64 = msg.get("image_base64").and_then(|i| i.as_str());

        if let Some(b64) = image_b64 {
            if !b64.trim().is_empty() {
                formatted_messages.push(json!({
                    "role": role,
                    "content": [
                        { "type": "text", "text": text },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": format!("data:image/jpeg;base64,{}", b64.trim())
                            }
                        }
                    ]
                }));
                continue;
            }
        }

        formatted_messages.push(json!({
            "role": role,
            "content": text
        }));
    }

    let payload = json!({
        "model": valid_model,
        "messages": formatted_messages,
        "stream": true,
    });

    let res = client
        .post("https://api.openai.com/v1/chat/completions")
        .bearer_auth(api_key)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("OpenAI network error: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let err_text = res.text().await.unwrap_or_default();
        return Err(format!("OpenAI Error (HTTP {}): {}", status, err_text));
    }

    let mut response = res.bytes_stream().eventsource();
    let mut full_content = String::new();
    let mut last_stream_error: Option<String> = None;

    while let Some(event_result) = response.next().await {
        match event_result {
            Ok(event) => {
                let data = event.data;
                if data == "[DONE]" {
                    break;
                }

                if let Ok(parsed) = serde_json::from_str::<Value>(&data) {
                    if let Some(choices) = parsed.get("choices").and_then(|c| c.as_array()) {
                        if let Some(choice) = choices.get(0) {
                            if let Some(delta) = choice.get("delta") {
                                if let Some(content) = delta.get("content").and_then(|c| c.as_str()) {
                                    full_content.push_str(content);
                                    let _ = app_handle.emit(event_name, content);
                                }
                            }
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("OpenAI EventSource error: {}", e);
                last_stream_error = Some(format!("Stream interrupted: {}", e));
            }
        }
    }

    if full_content.is_empty() {
        if let Some(err) = last_stream_error {
            return Err(err);
        }
    }

    Ok(full_content)
}

pub async fn stream_groq_response(
    app_handle: AppHandle,
    api_key: &str,
    model: &str,
    messages: Vec<Value>,
    event_name: &str,
) -> Result<String, String> {
    let client = Client::builder()
        .connect_timeout(std::time::Duration::from_secs(10))
        .build()
        .unwrap_or_else(|_| Client::new());
    let valid_model = normalize_groq_model(model);

    // Strip image_base64 fields — Groq doesn't support multimodal vision
    let formatted_messages: Vec<Value> = messages
        .into_iter()
        .map(|msg| {
            let role = msg.get("role").and_then(|r| r.as_str()).unwrap_or("user");
            let text = msg.get("content").and_then(|c| c.as_str()).unwrap_or("");
            json!({ "role": role, "content": text })
        })
        .collect();

    let payload = json!({
        "model": valid_model,
        "messages": formatted_messages,
        "stream": true,
    });

    let res = client
        .post("https://api.groq.com/openai/v1/chat/completions")
        .bearer_auth(api_key)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Groq network error: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let err_text = res.text().await.unwrap_or_default();
        return Err(format!("Groq Error (HTTP {}): {}", status, err_text));
    }

    let mut response = res.bytes_stream().eventsource();
    let mut full_content = String::new();
    let mut last_stream_error: Option<String> = None;

    while let Some(event_result) = response.next().await {
        match event_result {
            Ok(event) => {
                let data = event.data;
                if data == "[DONE]" {
                    break;
                }

                if let Ok(parsed) = serde_json::from_str::<Value>(&data) {
                    if let Some(choices) = parsed.get("choices").and_then(|c| c.as_array()) {
                        if let Some(choice) = choices.get(0) {
                            if let Some(delta) = choice.get("delta") {
                                if let Some(content) = delta.get("content").and_then(|c| c.as_str()) {
                                    full_content.push_str(content);
                                    let _ = app_handle.emit(event_name, content);
                                }
                            }
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("Groq EventSource error: {}", e);
                last_stream_error = Some(format!("Stream interrupted: {}", e));
            }
        }
    }

    if full_content.is_empty() {
        if let Some(err) = last_stream_error {
            return Err(err);
        }
    }

    Ok(full_content)
}

pub async fn stream_gemini_response(
    app_handle: AppHandle,
    api_key: &str,
    model: &str,
    messages: Vec<Value>,
    event_name: &str,
) -> Result<String, String> {
    let client = Client::builder()
        .connect_timeout(std::time::Duration::from_secs(10))
        .build()
        .unwrap_or_else(|_| Client::new());
    let valid_model = normalize_gemini_model(model);

    let mut contents = Vec::new();
    let mut system_instruction_text = String::new();

    for msg in messages {
        let role = msg.get("role").and_then(|r| r.as_str()).unwrap_or("user");
        let text = msg.get("content").and_then(|c| c.as_str()).unwrap_or("");
        let image_b64 = msg.get("image_base64").and_then(|i| i.as_str());

        if role == "system" {
            if !system_instruction_text.is_empty() {
                system_instruction_text.push_str("\n\n");
            }
            system_instruction_text.push_str(text);
            continue;
        }

        let gemini_role = if role == "assistant" { "model" } else { "user" };
        let mut parts = Vec::new();
        if !text.trim().is_empty() {
            parts.push(json!({ "text": text }));
        }

        if let Some(b64) = image_b64 {
            if !b64.trim().is_empty() {
                parts.push(json!({
                    "inline_data": {
                        "mime_type": "image/jpeg",
                        "data": b64.trim()
                    }
                }));
            }
        }

        if !parts.is_empty() {
            contents.push(json!({
                "role": gemini_role,
                "parts": parts
            }));
        }
    }

    let mut payload_map = serde_json::Map::new();
    payload_map.insert("contents".to_string(), json!(contents));
    if !system_instruction_text.is_empty() {
        payload_map.insert(
            "system_instruction".to_string(),
            json!({
                "parts": [{ "text": system_instruction_text }]
            }),
        );
    }
    let payload = Value::Object(payload_map);

    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{}:streamGenerateContent?alt=sse",
        valid_model
    );

    let res = client
        .post(&url)
        .header("x-goog-api-key", api_key)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Gemini network error: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let err_text = res.text().await.unwrap_or_default();
        return Err(format!("Gemini API Error (HTTP {}): {}", status, err_text));
    }

    let mut response = res.bytes_stream().eventsource();
    let mut full_content = String::new();
    let mut last_stream_error: Option<String> = None;

    while let Some(event_result) = response.next().await {
        match event_result {
            Ok(event) => {
                let data = event.data;
                if let Ok(parsed) = serde_json::from_str::<Value>(&data) {
                    if let Some(candidates) = parsed.get("candidates").and_then(|c| c.as_array()) {
                        if let Some(candidate) = candidates.get(0) {
                            if let Some(content) = candidate.get("content") {
                                if let Some(parts) = content.get("parts").and_then(|p| p.as_array()) {
                                    for part in parts {
                                        if let Some(text) = part.get("text").and_then(|t| t.as_str()) {
                                            full_content.push_str(text);
                                            let _ = app_handle.emit(event_name, text);
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("Gemini EventSource error: {}", e);
                last_stream_error = Some(format!("Stream interrupted: {}", e));
            }
        }
    }

    if full_content.is_empty() {
        if let Some(err) = last_stream_error {
            return Err(err);
        }
    }

    Ok(full_content)
}

pub async fn stream_anthropic_response(
    app_handle: AppHandle,
    api_key: &str,
    model: &str,
    messages: Vec<Value>,
    event_name: &str,
) -> Result<String, String> {
    let client = Client::builder()
        .connect_timeout(std::time::Duration::from_secs(10))
        .build()
        .unwrap_or_else(|_| Client::new());

    let mut anthropic_messages = Vec::new();
    let mut system_prompt = String::new();

    for msg in messages {
        let role = msg.get("role").and_then(|r| r.as_str()).unwrap_or("user");
        let text = msg.get("content").and_then(|c| c.as_str()).unwrap_or("");
        let image_b64 = msg.get("image_base64").and_then(|i| i.as_str());

        if role == "system" {
            if !system_prompt.is_empty() {
                system_prompt.push_str("\n\n");
            }
            system_prompt.push_str(text);
        } else if let Some(b64) = image_b64 {
            if !b64.trim().is_empty() {
                anthropic_messages.push(json!({
                    "role": role,
                    "content": [
                        { "type": "text", "text": text },
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": "image/jpeg",
                                "data": b64.trim()
                            }
                        }
                    ]
                }));
            } else {
                anthropic_messages.push(json!({
                    "role": role,
                    "content": text
                }));
            }
        } else {
            anthropic_messages.push(json!({
                "role": role,
                "content": text
            }));
        }
    }

    let valid_model = normalize_anthropic_model(model);
    let mut payload_map = serde_json::Map::new();
    payload_map.insert("model".to_string(), json!(valid_model));
    payload_map.insert("max_tokens".to_string(), json!(4096));
    payload_map.insert("messages".to_string(), json!(anthropic_messages));
    payload_map.insert("stream".to_string(), json!(true));
    if !system_prompt.is_empty() {
        payload_map.insert("system".to_string(), json!(system_prompt));
    }
    let payload = Value::Object(payload_map);

    let res = client
        .post("https://api.anthropic.com/v1/messages")
        .header("x-api-key", api_key)
        .header("anthropic-version", "2023-06-01")
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Anthropic network error: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let err_text = res.text().await.unwrap_or_default();
        return Err(format!("Anthropic API Error (HTTP {}): {}", status, err_text));
    }

    let mut response = res.bytes_stream().eventsource();
    let mut full_content = String::new();
    let mut last_stream_error: Option<String> = None;

    while let Some(event_result) = response.next().await {
        match event_result {
            Ok(event) => {
                let data = event.data;
                if let Ok(parsed) = serde_json::from_str::<Value>(&data) {
                    if let Some(event_type) = parsed.get("type").and_then(|t| t.as_str()) {
                        if event_type == "content_block_delta" {
                            if let Some(delta) = parsed.get("delta") {
                                if let Some(text) = delta.get("text").and_then(|t| t.as_str()) {
                                    full_content.push_str(text);
                                    let _ = app_handle.emit(event_name, text);
                                }
                            }
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("Anthropic EventSource error: {}", e);
                last_stream_error = Some(format!("Stream interrupted: {}", e));
            }
        }
    }

    if full_content.is_empty() {
        if let Some(err) = last_stream_error {
            return Err(err);
        }
    }

    Ok(full_content)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_gemini_models() {
        assert_eq!(normalize_gemini_model("gemini-3.7-flash"), "gemini-3.7-flash");
        assert_eq!(normalize_gemini_model("gemini-3.1-pro"), "gemini-3.1-pro");
        assert_eq!(normalize_gemini_model("gemini-pro"), "gemini-3.1-pro");
        assert_eq!(normalize_gemini_model("gemini-flash"), "gemini-3.7-flash");
        assert_eq!(normalize_gemini_model("unknown-custom"), "gemini-3.7-flash");
    }

    #[test]
    fn test_normalize_openai_models() {
        assert_eq!(normalize_openai_model("gpt-5.4"), "gpt-5.4");
        assert_eq!(normalize_openai_model("gpt-4o"), "gpt-4o");
        assert_eq!(normalize_openai_model("o4-mini"), "o4-mini");
        assert_eq!(normalize_openai_model("unknown"), "gpt-4o");
    }

    #[test]
    fn test_normalize_anthropic_models() {
        assert_eq!(normalize_anthropic_model("claude-sonnet-5"), "claude-sonnet-5");
        assert_eq!(normalize_anthropic_model("claude-opus-5"), "claude-opus-5");
        assert_eq!(normalize_anthropic_model("claude-sonnet-4.6"), "claude-sonnet-4.6");
        assert_eq!(normalize_anthropic_model("custom"), "claude-sonnet-5");
    }

    #[test]
    fn test_normalize_groq_models() {
        assert_eq!(normalize_groq_model("llama-3.3-70b-versatile"), "llama-3.3-70b-versatile");
        assert_eq!(normalize_groq_model("gpt-oss-120b"), "gpt-oss-120b");
        assert_eq!(normalize_groq_model("llama-4-scout-17b"), "llama-4-scout-17b");
        assert_eq!(normalize_groq_model("unknown"), "llama-3.3-70b-versatile");
    }
}
