use eventsource_stream::Eventsource;
use futures::StreamExt;
use reqwest::Client;
use serde_json::{json, Value};
use tauri::AppHandle;
use tauri::Emitter;

pub async fn stream_openai_response(
    app_handle: AppHandle,
    api_key: &str,
    model: &str,
    messages: Vec<Value>,
) -> Result<String, String> {
    let client = Client::new();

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
        "model": model,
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
                                    let _ = app_handle.emit("ai-stream-chunk", content);
                                }
                            }
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("OpenAI EventSource error: {}", e);
            }
        }
    }

    Ok(full_content)
}

pub async fn stream_groq_response(
    app_handle: AppHandle,
    api_key: &str,
    model: &str,
    messages: Vec<Value>,
) -> Result<String, String> {
    let client = Client::new();

    let payload = json!({
        "model": model,
        "messages": messages,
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
                                    let _ = app_handle.emit("ai-stream-chunk", content);
                                }
                            }
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("Groq EventSource error: {}", e);
            }
        }
    }

    Ok(full_content)
}

pub async fn stream_gemini_response(
    app_handle: AppHandle,
    api_key: &str,
    model: &str,
    messages: Vec<Value>,
) -> Result<String, String> {
    let client = Client::new();

    // Map messages to Gemini contents format with multimodal image support
    let mut contents = Vec::new();
    for msg in messages {
        let role = msg.get("role").and_then(|r| r.as_str()).unwrap_or("user");
        let gemini_role = if role == "assistant" { "model" } else { "user" };
        let text = msg.get("content").and_then(|c| c.as_str()).unwrap_or("");
        let image_b64 = msg.get("image_base64").and_then(|i| i.as_str());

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

    let payload = json!({
        "contents": contents
    });

    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{}:streamGenerateContent?alt=sse&key={}",
        model, api_key
    );

    let res = client
        .post(&url)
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
                                            let _ = app_handle.emit("ai-stream-chunk", text);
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
            }
        }
    }

    Ok(full_content)
}

pub async fn stream_anthropic_response(
    app_handle: AppHandle,
    api_key: &str,
    model: &str,
    messages: Vec<Value>,
) -> Result<String, String> {
    let client = Client::new();

    let mut anthropic_messages = Vec::new();
    let mut system_prompt = String::new();

    for msg in messages {
        let role = msg.get("role").and_then(|r| r.as_str()).unwrap_or("user");
        let text = msg.get("content").and_then(|c| c.as_str()).unwrap_or("");
        let image_b64 = msg.get("image_base64").and_then(|i| i.as_str());

        if role == "system" {
            system_prompt = text.to_string();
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

    let mut payload_map = serde_json::Map::new();
    payload_map.insert("model".to_string(), json!(model));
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
                                    let _ = app_handle.emit("ai-stream-chunk", text);
                                }
                            }
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("Anthropic EventSource error: {}", e);
            }
        }
    }

    Ok(full_content)
}
