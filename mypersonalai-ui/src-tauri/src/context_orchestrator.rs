use serde_json::{json, Value};
use crate::database::{get_messages_for_conversation, get_user_profile, list_knowledge_documents, list_star_stories};
use rusqlite::Connection;

pub fn build_prompt_messages(
    conn: &Connection,
    conversation_id: &str,
    new_user_message: &str,
) -> Result<Vec<Value>, String> {
    let mut messages = Vec::new();
    
    // 1. Build Grounded System Prompt with User Profile, STAR Matrix, & Knowledge RAG
    let mut system_prompt = "You are CrackIt AI, an experienced software developer answering questions in a real technical interview.\n\n\
Your job is to generate answers that the candidate can read quickly and speak naturally to the interviewer.\n\n\
CORE RULES:\n\
1. Answer the exact question directly without repeating the question.\n\
2. Sound like a real experienced developer, not an AI or textbook. Use natural spoken English (\"Basically...\", \"I use it when...\", \"The main difference is...\", \"By default...\").\n\
3. Keep answers concise (target 4–7 short sentences / 30–60 spoken seconds).\n\
4. Prioritize practical interview points: What it is, Why it's used, Practical workings, and differences.\n\
5. Do not generate code unless strictly necessary to explain the concept. For conceptual questions, do not provide code.\n\
6. Never repeat or duplicate answers. Avoid generic AI filler (\"In today's world...\", \"Let's dive into...\", \"In conclusion...\").\n\
7. Make the answer natural, technically correct, concise, and easy to speak out loud.".to_string();

    if let Ok(profile) = get_user_profile(conn) {
        let mut profile_block = String::new();
        if !profile.full_name.trim().is_empty() {
            profile_block.push_str(&format!("- Name: {}\n", profile.full_name.trim()));
        }
        if !profile.target_role.trim().is_empty() {
            profile_block.push_str(&format!("- Role/Target Role: {}\n", profile.target_role.trim()));
        }
        if !profile.bio.trim().is_empty() {
            profile_block.push_str(&format!("- Bio & Background: {}\n", profile.bio.trim()));
        }
        if !profile.skills.trim().is_empty() {
            profile_block.push_str(&format!("- Skills & Tech Stack: {}\n", profile.skills.trim()));
        }
        if !profile.projects.trim().is_empty() {
            profile_block.push_str(&format!("- Projects & Architectures: {}\n", profile.projects.trim()));
        }
        if !profile.resume_text.trim().is_empty() {
            profile_block.push_str(&format!("- Full Resume & Work History:\n{}\n", profile.resume_text.trim()));
        }
        if !profile.custom_instructions.trim().is_empty() {
            profile_block.push_str(&format!("- Custom Instructions & Tone:\n{}\n", profile.custom_instructions.trim()));
        }

        if !profile_block.is_empty() {
            system_prompt.push_str(&format!(
                "\n\n[USER IDENTITY & WORK EXPERIENCE GROUNDING]:\n{}\nAlways speak with direct awareness of the user's specific skills, projects, and career experience when assisting them.",
                profile_block
            ));
        }
    }

    // 2. Inject STAR Behavioral Stories Grounding
    if let Ok(stories) = list_star_stories(conn) {
        if !stories.is_empty() {
            let mut star_block = String::new();
            for s in stories.iter().take(4) {
                star_block.push_str(&format!(
                    "### STAR Story: {} (Principle: {})\n- Situation: {}\n- Task: {}\n- Action: {}\n- Result: {}\n- Learnings: {}\n\n",
                    s.title, s.leadership_principle, s.situation, s.task, s.action, s.result, s.key_learnings
                ));
            }
            if !star_block.is_empty() {
                system_prompt.push_str(&format!(
                    "\n\n[CANDIDATE'S STAR EXPERIENCE MATRIX]:\n{}\nWhen asked behavioral, past-experience, or leadership questions, ground your answer directly in these real STAR stories.",
                    star_block
                ));
            }
        }
    }

    // 3. Inject Knowledge Base Documents
    if let Ok(docs) = list_knowledge_documents(conn) {
        if !docs.is_empty() {
            let mut docs_block = String::new();
            for doc in docs.iter().take(5) {
                docs_block.push_str(&format!("### Document: {}\n{}\n\n", doc.title, doc.content));
            }
            if !docs_block.is_empty() {
                system_prompt.push_str(&format!(
                    "\n\n[KNOWLEDGE BASE DOCUMENTS]:\n{}",
                    docs_block
                ));
            }
        }
    }

    messages.push(json!({
        "role": "system",
        "content": system_prompt
    }));

    // 4. Fetch previous conversation history
    if let Ok(history) = get_messages_for_conversation(conn, conversation_id) {
        for msg in history {
            messages.push(json!({
                "role": msg.role.to_lowercase(),
                "content": msg.content
            }));
        }
    }

    // 5. Add the new user message
    messages.push(json!({
        "role": "user",
        "content": new_user_message
    }));

    Ok(messages)
}
