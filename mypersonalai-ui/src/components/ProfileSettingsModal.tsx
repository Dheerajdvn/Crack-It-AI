import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  KeyRound,
  Loader2,
  Mic,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Type,
  UploadCloud,
  User,
  X,
} from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import type { StarStory } from '../types/chat';

interface UserProfileData {
  fullName: string;
  targetRole: string;
  bio: string;
  skills: string;
  projects: string;
  resumeText: string;
  customInstructions: string;
}

interface KnowledgeDocument {
  id: string;
  title: string;
  docType: string;
  content: string;
  createdAt: string;
}

type CredentialProvider = 'OPENAI' | 'GEMINI' | 'ANTHROPIC' | 'GROQ';

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCredentialsUpdated?: () => void;
}

const AUDIO_STT_MODELS = [
  {
    id: 'whisper-large-v3-turbo',
    provider: 'GROQ',
    name: 'Groq Whisper Large v3 Turbo',
    badge: 'Ultra-Fast (Sub-100ms)',
    desc: 'Lightning speed transcription on Groq LPUs. Ideal for live interview calls.',
  },
  {
    id: 'whisper-large-v3',
    provider: 'GROQ',
    name: 'Groq Whisper Large v3',
    badge: 'Highest Accuracy',
    desc: 'State-of-the-art transcription fidelity across technical coding terms & accents.',
  },
  {
    id: 'distil-whisper-large-v3-en',
    provider: 'GROQ',
    name: 'Groq Distil-Whisper Large v3 EN',
    badge: 'English Optimized',
    desc: 'Distilled English-optimized speech recognition with minimal latency.',
  },
  {
    id: 'whisper-1',
    provider: 'OPENAI',
    name: 'OpenAI Whisper-1',
    badge: 'Official OpenAI',
    desc: 'Official cloud transcription model with multilingual support across 99+ languages.',
  },
];

const PROVIDER_MODELS: Record<CredentialProvider, { id: string; name: string; desc: string }[]> = {
  GEMINI: [
    { id: 'gemini-3.7-flash', name: 'Gemini 3.7 Flash Medium', desc: 'State-of-the-art multimodal vision & fast reasoning (Recommended)' },
    { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash Medium', desc: 'High-performance fast agentic inference' },
    { id: 'gemini-3.5-flash', name: 'Gemini 3.5 Flash Medium', desc: 'Sustained reasoning & coding tasks' },
    { id: 'gemini-3.1-pro', name: 'Gemini 3.1 Pro Low', desc: 'Frontier reasoning & complex system design' },
  ],
  GROQ: [
    { id: 'gpt-oss-120b', name: 'GPT-OSS 120B (Medium)', desc: 'Ultra-high speed open-weights model on Groq LPU' },
    { id: 'llama-3.3-70b-versatile', name: 'LLaMA 3.3 70B Versatile', desc: '300+ tokens/sec lightning speed (Ideal for Live Calls)' },
    { id: 'deepseek-r1-distill-llama-70b', name: 'DeepSeek R1 Distill 70B', desc: 'High-level mathematical & coding reasoning' },
    { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B (32k)', desc: 'Large context window fast analysis' },
  ],
  OPENAI: [
    { id: 'gpt-5.4', name: 'GPT-5.4 Flagship', desc: 'Next-gen flagship multimodal intelligence' },
    { id: 'gpt-4o', name: 'GPT-4o (Omni)', desc: 'Flagship multimodal vision & reasoning' },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini', desc: 'Fast, lightweight and cost effective' },
  ],
  ANTHROPIC: [
    { id: 'claude-sonnet-4.6', name: 'Claude Sonnet 4.6 (Thinking)', desc: 'Top-tier software architecture and nuanced reasoning' },
    { id: 'claude-opus-4.6', name: 'Claude Opus 4.6 (Thinking)', desc: 'Complex reasoning & system design' },
    { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet v2', desc: 'Precision code generation & writing' },
  ],
};

const STAR_TEMPLATES = [
  {
    title: 'Distributed Cache Stampede Outage Mitigation',
    targetCompany: 'Amazon / Meta / Cloud',
    leadershipPrinciple: 'Bias for Action & Dive Deep',
    situation: 'During peak Black Friday traffic, a Redis cluster node failure triggered a cache stampede, causing database CPU to spike to 99% and degrading checkout latency by 4x.',
    task: 'I needed to immediately restore service health and architect a permanent resilience mechanism without losing in-flight payment transactions.',
    action: 'Implemented probabilistic early cache expiration (XFetch algorithm) combined with single-flight mutex locking. Deployed hot-standby Redis read-replicas with automatic DNS failover.',
    result: 'Reduced database peak load by 85%, dropped P99 checkout latency from 3.2s to 120ms, and achieved 99.99% uptime with zero payment drops.',
    keyLearnings: 'Always protect downstream datastores with distributed circuit breakers and probabilistic cache refreshing rather than simple TTLs.',
  },
  {
    title: 'Cross-Team Event Architecture Alignment Dispute',
    targetCompany: 'Google / Stripe / FinTech',
    leadershipPrinciple: 'Have Backbone; Disagree & Commit',
    situation: 'Two engineering teams were deadlocked between choosing Apache Kafka vs RabbitMQ for our core financial transaction settlement pipeline.',
    task: 'As the Technical Lead, I had to resolve the architectural conflict, establish consensus, and deliver the settlement engine on schedule.',
    action: 'Created an objective benchmark matrix evaluating exactly-once semantics, partition rebalancing latency, and operational overhead. Built a working PoC showing Kafka transactional producers met our 50k TPS requirement with sub-10ms delivery.',
    result: 'Both teams aligned around the data-driven benchmark. Delivered the settlement service 2 weeks ahead of schedule with zero transaction reconciliations needed in year 1.',
    keyLearnings: 'Objective technical benchmarks and working PoCs remove emotional deadlocks faster than endless design doc reviews.',
  },
];

export function ProfileSettingsModal({ isOpen, onClose, onCredentialsUpdated }: ProfileSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'api_keys' | 'profile' | 'star' | 'resume' | 'audio_screen' | 'guide'>('api_keys');
  const [defaultProvider, setDefaultProvider] = useState<CredentialProvider>(() => {
    return (localStorage.getItem('crackit_default_provider') as CredentialProvider) || (localStorage.getItem('mypersonalai_default_provider') as CredentialProvider) || 'GEMINI';
  });
  const [selectedModels, setSelectedModels] = useState<Record<CredentialProvider, string>>(() => {
    return {
      GEMINI: localStorage.getItem('crackit_model_GEMINI') || localStorage.getItem('mypersonalai_model_GEMINI') || 'gemini-3.7-flash',
      GROQ: localStorage.getItem('crackit_model_GROQ') || localStorage.getItem('mypersonalai_model_GROQ') || 'llama-3.3-70b-versatile',
      OPENAI: localStorage.getItem('crackit_model_OPENAI') || localStorage.getItem('mypersonalai_model_OPENAI') || 'gpt-4o',
      ANTHROPIC: localStorage.getItem('crackit_model_ANTHROPIC') || localStorage.getItem('mypersonalai_model_ANTHROPIC') || 'claude-sonnet-4.6',
    };
  });

  const [dynamicModels, setDynamicModels] = useState<Record<CredentialProvider, { id: string; name: string; desc: string }[]>>(() => {
    return PROVIDER_MODELS;
  });

  const [fetchingModels, setFetchingModels] = useState<Record<CredentialProvider, boolean>>({
    GEMINI: false,
    GROQ: false,
    OPENAI: false,
    ANTHROPIC: false,
  });

  const [selectedSttModel, setSelectedSttModel] = useState<string>(() => {
    return localStorage.getItem('crackit_stt_model') || localStorage.getItem('mypersonalai_stt_model') || 'whisper-large-v3-turbo';
  });

  const [isDragging, setIsDragging] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfileData>({
    fullName: '',
    targetRole: '',
    bio: '',
    skills: '',
    projects: '',
    resumeText: '',
    customInstructions: '',
  });

  // STAR Stories State
  const [starStories, setStarStories] = useState<StarStory[]>([]);
  const [showAddStar, setShowAddStar] = useState(false);
  const [starTitle, setStarTitle] = useState('');
  const [starCompany, setStarCompany] = useState('');
  const [starPrinciple, setStarPrinciple] = useState('');
  const [starSituation, setStarSituation] = useState('');
  const [starTask, setStarTask] = useState('');
  const [starAction, setStarAction] = useState('');
  const [starResult, setStarResult] = useState('');
  const [starLearnings, setStarLearnings] = useState('');

  // Documents State
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocType, setNewDocType] = useState('project');
  const [newDocContent, setNewDocContent] = useState('');
  const [showAddDoc, setShowAddDoc] = useState(false);

  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Audio & HUD settings
  const [ocrInterval, setOcrInterval] = useState('3');
  const [hudFontSize, setHudFontSize] = useState<number>(() => {
    return parseInt(localStorage.getItem('crackit_hud_font_size') || '13', 10);
  });

  const handleHudFontSizeChange = (size: number) => {
    setHudFontSize(size);
    localStorage.setItem('crackit_hud_font_size', size.toString());
    window.dispatchEvent(new Event('crackit_hud_font_size_changed'));
  };

  // API Credentials State
  const [credentialsStatus, setCredentialsStatus] = useState<Record<CredentialProvider, boolean>>({
    OPENAI: false,
    GEMINI: false,
    ANTHROPIC: false,
    GROQ: false,
  });
  const [apiKeys, setApiKeys] = useState<Record<CredentialProvider, string>>({
    OPENAI: '',
    GEMINI: '',
    ANTHROPIC: '',
    GROQ: '',
  });
  const [showKeys, setShowKeys] = useState<Record<CredentialProvider, boolean>>({
    OPENAI: false,
    GEMINI: false,
    ANTHROPIC: false,
    GROQ: false,
  });
  const [savingKey, setSavingKey] = useState<CredentialProvider | null>(null);
  const [keySavedMessage, setKeySavedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadProfileAndDocs();
      loadStarStories();
      loadCredentialsStatus();
    }
  }, [isOpen]);

  const loadProfileAndDocs = async () => {
    try {
      const p = await invoke<UserProfileData>('get_user_profile');
      setProfile(p);
      const docs = await invoke<KnowledgeDocument[]>('list_knowledge_documents');
      setDocuments(docs);
    } catch (err) {
      console.error('Failed to load user profile or documents:', err);
    }
  };

  const loadStarStories = async () => {
    try {
      const stories = await invoke<StarStory[]>('list_star_stories');
      setStarStories(stories);
    } catch (err) {
      console.error('Failed to load STAR stories:', err);
    }
  };

  const loadCredentialsStatus = async () => {
    try {
      const providers: CredentialProvider[] = ['OPENAI', 'GEMINI', 'ANTHROPIC', 'GROQ'];
      const results = await Promise.all(
        providers.map(async (p) => {
          const res = await invoke<{ configured: boolean }>('get_provider_credential_status', { provider: p });
          return [p, res.configured] as const;
        })
      );
      setCredentialsStatus(Object.fromEntries(results) as Record<CredentialProvider, boolean>);
    } catch (err) {
      console.error('Failed to load credential statuses:', err);
    }
  };

  const handleFetchModels = async (provider: CredentialProvider) => {
    setFetchingModels((prev) => ({ ...prev, [provider]: true }));
    setError(null);
    try {
      const key = apiKeys[provider].trim() || undefined;
      const fetched = await invoke<{ id: string; name: string; description: string }[]>('fetch_provider_models', {
        provider,
        apiKey: key,
      });
      if (fetched && fetched.length > 0) {
        const formatted = fetched.map((m) => ({ id: m.id, name: m.name, desc: m.description }));
        setDynamicModels((prev) => ({ ...prev, [provider]: formatted }));
        if (!fetched.some((m) => m.id === selectedModels[provider])) {
          handleModelChange(provider, fetched[0].id);
        }
        setKeySavedMessage(`⚡ Live fetched ${fetched.length} models for ${provider}!`);
        setTimeout(() => setKeySavedMessage(null), 3500);
      }
    } catch (err: any) {
      setError(typeof err === 'string' ? err : `Failed to fetch models from ${provider}: ${err?.message || err}`);
    } finally {
      setFetchingModels((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const handleSaveCredential = async (provider: CredentialProvider) => {
    const key = apiKeys[provider].trim();
    if (!key) return;

    setSavingKey(provider);
    setError(null);
    try {
      await invoke('save_provider_credential', { provider, apiKey: key });
      await loadCredentialsStatus();
      setApiKeys((prev) => ({ ...prev, [provider]: '' }));
      setKeySavedMessage(`${provider} API key securely saved! Fetching account models...`);
      setTimeout(() => setKeySavedMessage(null), 3000);
      if (onCredentialsUpdated) onCredentialsUpdated();

      // Automatically fetch models for this provider
      void handleFetchModels(provider);
    } catch (err) {
      setError(typeof err === 'string' ? err : `Failed to save ${provider} API key`);
    } finally {
      setSavingKey(null);
    }
  };

  const handleModelChange = (provider: CredentialProvider, modelId: string) => {
    const next = { ...selectedModels, [provider]: modelId };
    setSelectedModels(next);
    localStorage.setItem(`crackit_model_${provider}`, modelId);
  };

  const handleSttModelChange = (modelId: string) => {
    setSelectedSttModel(modelId);
    localStorage.setItem('crackit_stt_model', modelId);
    const m = AUDIO_STT_MODELS.find((item) => item.id === modelId);
    if (m) {
      localStorage.setItem('crackit_stt_provider', m.provider);
    }
  };

  const handleDefaultProviderChange = (provider: CredentialProvider) => {
    setDefaultProvider(provider);
    localStorage.setItem('crackit_default_provider', provider);
    localStorage.setItem('crackit_primary_provider', provider);
  };

  const parsePdfContent = async (file: File): Promise<string> => {
    try {
      const buffer = await file.arrayBuffer();
      const uint8 = new Uint8Array(buffer);
      const textDecoder = new TextDecoder('utf-8');
      const raw = textDecoder.decode(uint8);

      // Extract text chunks from PDF streams
      const textMatches: string[] = [];
      const parenRegex = /\(([^\)]+)\)/g;
      let match;
      while ((match = parenRegex.exec(raw)) !== null) {
        const cleaned = match[1].replace(/\\([()\\])/g, '$1').trim();
        if (cleaned.length > 1 && !cleaned.startsWith('/') && !cleaned.includes('Font') && !cleaned.includes('ProcSet')) {
          textMatches.push(cleaned);
        }
      }

      if (textMatches.length > 5) {
        return textMatches.join(' ');
      }

      // Fallback: strip binary byte sequences
      const printable = raw.replace(/[^\x20-\x7E\t\n\r]/g, ' ').replace(/\s+/g, ' ').trim();
      return printable.length > 40 ? printable : `[Ingested Document: ${file.name}]`;
    } catch {
      return await file.text();
    }
  };

  const processUploadedFiles = async (files: File[]) => {
    try {
      let count = 0;
      for (const file of files) {
        const isPdf = file.name.toLowerCase().endsWith('.pdf');
        const text = isPdf ? await parsePdfContent(file) : await file.text();
        const doc: KnowledgeDocument = {
          id: `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          title: file.name,
          docType: isPdf ? 'resume_pdf' : 'document',
          content: text,
          createdAt: new Date().toISOString(),
        };
        await invoke('create_knowledge_document', { doc });
        setDocuments((prev) => [doc, ...prev]);
        count++;
      }
      setUploadMessage(`✅ Successfully parsed & indexed ${count} file(s) into local RAG knowledge base!`);
      setTimeout(() => setUploadMessage(null), 4000);
    } catch (err: any) {
      setError(`Failed to read uploaded file: ${err?.message || err}`);
    }
  };

  const handleFileDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    await processUploadedFiles(files);
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    await processUploadedFiles(files);
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    setError(null);
    try {
      await invoke('save_user_profile', { profile });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
    } catch (err) {
      setError(typeof err === 'string' ? err : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleAddStarStory = async () => {
    if (!starTitle.trim() || !starSituation.trim() || !starAction.trim()) return;
    try {
      const story: StarStory = {
        id: `star_${Date.now()}`,
        title: starTitle.trim(),
        targetCompany: starCompany.trim(),
        leadershipPrinciple: starPrinciple.trim(),
        situation: starSituation.trim(),
        task: starTask.trim(),
        action: starAction.trim(),
        result: starResult.trim(),
        keyLearnings: starLearnings.trim(),
        createdAt: new Date().toISOString(),
      };
      await invoke('create_star_story', { story });
      setStarStories([story, ...starStories]);
      setStarTitle('');
      setStarCompany('');
      setStarPrinciple('');
      setStarSituation('');
      setStarTask('');
      setStarAction('');
      setStarResult('');
      setStarLearnings('');
      setShowAddStar(false);
    } catch (err) {
      console.error('Failed to create STAR story:', err);
    }
  };

  const handleDeleteStarStory = async (id: string) => {
    try {
      await invoke('delete_star_story', { id });
      setStarStories(starStories.filter((s) => s.id !== id));
    } catch (err) {
      console.error('Failed to delete STAR story:', err);
    }
  };

  const applyTemplate = (t: typeof STAR_TEMPLATES[0]) => {
    setStarTitle(t.title);
    setStarCompany(t.targetCompany);
    setStarPrinciple(t.leadershipPrinciple);
    setStarSituation(t.situation);
    setStarTask(t.task);
    setStarAction(t.action);
    setStarResult(t.result);
    setStarLearnings(t.keyLearnings);
    setShowAddStar(true);
  };

  const handleAddDocument = async () => {
    if (!newDocTitle.trim() || !newDocContent.trim()) return;
    try {
      const doc: KnowledgeDocument = {
        id: `doc_${Date.now()}`,
        title: newDocTitle.trim(),
        docType: newDocType,
        content: newDocContent.trim(),
        createdAt: new Date().toISOString(),
      };
      await invoke('create_knowledge_document', { doc });
      setDocuments([doc, ...documents]);
      setNewDocTitle('');
      setNewDocContent('');
      setShowAddDoc(false);
    } catch (err) {
      console.error('Failed to create knowledge document:', err);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      await invoke('delete_knowledge_document', { id });
      setDocuments(documents.filter((d) => d.id !== id));
    } catch (err) {
      console.error('Failed to delete document:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative flex h-[88vh] w-full max-w-4xl flex-col rounded-2xl border border-[#282a32] bg-[#111214] text-slate-100 shadow-2xl overflow-hidden font-sans">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#22242a] bg-[#16171a] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
              <Bot size={20} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Interview AI Settings & Candidate Profile</h2>
              <p className="text-xs text-slate-400">Configure AI Providers, STAR Behavioral Matrix, RAG Knowledge & Voice Perception</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#22242a] hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[#22242a] bg-[#141518] px-6 gap-2 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('api_keys')}
            className={`flex items-center gap-2 border-b-2 py-3 px-3 text-xs font-medium transition-colors ${
              activeTab === 'api_keys'
                ? 'border-blue-500 text-blue-400 bg-white/[0.02]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound size={14} />
            <span>AI Models & API Keys</span>
          </button>

          <button
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2 border-b-2 py-3 px-3 text-xs font-medium transition-colors ${
              activeTab === 'profile'
                ? 'border-blue-500 text-blue-400 bg-white/[0.02]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <User size={14} />
            <span>Profile & Identity</span>
          </button>

          {/* ⭐ STAR Stories Tab */}
          <button
            onClick={() => setActiveTab('star')}
            className={`flex items-center gap-2 border-b-2 py-3 px-3 text-xs font-medium transition-colors ${
              activeTab === 'star'
                ? 'border-amber-500 text-amber-400 bg-white/[0.02]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Award size={14} className="text-amber-400" />
            <span>⭐ STAR Experience Matrix</span>
            <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] text-amber-300 font-mono">
              {starStories.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('resume')}
            className={`flex items-center gap-2 border-b-2 py-3 px-3 text-xs font-medium transition-colors ${
              activeTab === 'resume'
                ? 'border-blue-500 text-blue-400 bg-white/[0.02]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText size={14} />
            <span>Resume & Project RAG</span>
            <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-[10px] text-emerald-300 font-mono">
              {documents.length} docs
            </span>
          </button>

          <button
            onClick={() => setActiveTab('audio_screen')}
            className={`flex items-center gap-2 border-b-2 py-3 px-3 text-xs font-medium transition-colors ${
              activeTab === 'audio_screen'
                ? 'border-blue-500 text-blue-400 bg-white/[0.02]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mic size={14} />
            <span>Audio, Vision & HUD Settings</span>
          </button>

          <button
            onClick={() => setActiveTab('guide')}
            className={`flex items-center gap-2 border-b-2 py-3 px-3 text-xs font-medium transition-colors ${
              activeTab === 'guide'
                ? 'border-indigo-500 text-indigo-400 bg-white/[0.02]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen size={14} />
            <span>📖 Guide</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#111214]">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          {keySavedMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <CheckCircle2 size={15} />
              <span>{keySavedMessage}</span>
            </div>
          )}
          {/* TAB 0: AI Models & API Keys */}
          {activeTab === 'api_keys' && (
            <div className="space-y-6">
              {/* SECTION 1: Chat & Reasoning AI Models */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#22242a] pb-2">
                  <div className="flex items-center gap-2">
                    <div className="rounded-lg bg-blue-500/10 p-1.5 text-blue-400 border border-blue-500/20">
                      <Bot size={16} />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                        1. Chat & System Design AI Engine (LLM)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Select which model powers live chat answers, STAR storytelling, and coding solutions.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">Default Chat Engine:</span>
                    <select
                      value={defaultProvider}
                      onChange={(e) => handleDefaultProviderChange(e.target.value as CredentialProvider)}
                      className="rounded-lg border border-[#2f3340] bg-[#16171b] px-3 py-1 text-xs text-white outline-none cursor-pointer font-medium"
                    >
                      <option value="GEMINI">Google Gemini</option>
                      <option value="GROQ">Groq Cloud</option>
                      <option value="OPENAI">OpenAI</option>
                      <option value="ANTHROPIC">Anthropic Claude</option>
                    </select>
                  </div>
                </div>

                {/* Provider Key Configurations */}
                {(['GEMINI', 'GROQ', 'OPENAI', 'ANTHROPIC'] as CredentialProvider[]).map((provider) => {
                  const isConfigured = credentialsStatus[provider];
                  const isSelectedDefault = defaultProvider === provider;
                  const models = dynamicModels[provider] || PROVIDER_MODELS[provider];
                  const isFetching = fetchingModels[provider];

                  return (
                    <div
                      key={provider}
                      className={`rounded-xl border p-4 transition-all ${
                        isSelectedDefault
                          ? 'border-blue-500/50 bg-[#161922]'
                          : isConfigured
                          ? 'border-[#2a2e38] bg-[#16171a]'
                          : 'border-[#22242a] bg-[#131417] opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white">{provider}</span>
                          {isSelectedDefault && (
                            <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[10px] font-semibold text-blue-400 border border-blue-500/30">
                              Active Chat Default
                            </span>
                          )}
                          {isConfigured ? (
                            <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                              <Check size={11} /> Configured in DPAPI
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500">Not Configured</span>
                          )}
                        </div>

                        {/* Model Selector & Auto Fetch Button */}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => void handleFetchModels(provider)}
                            disabled={isFetching || (!isConfigured && !apiKeys[provider].trim())}
                            title="Query live API endpoint to fetch available account models"
                            className="flex items-center gap-1 rounded-lg border border-[#333744] bg-[#1c1e24] hover:bg-[#252830] px-2 py-1 text-[10px] font-medium text-slate-300 transition disabled:opacity-40"
                          >
                            {isFetching ? <Loader2 size={11} className="animate-spin text-blue-400" /> : <RefreshCw size={11} className="text-blue-400" />}
                            <span>{isFetching ? 'Fetching…' : 'Fetch Models'}</span>
                          </button>

                          <select
                            value={selectedModels[provider]}
                            onChange={(e) => handleModelChange(provider, e.target.value)}
                            className="rounded-lg border border-[#2f3340] bg-[#111214] px-2.5 py-1 text-xs text-white outline-none cursor-pointer max-w-xs"
                          >
                            {models.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* API Key Input */}
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showKeys[provider] ? 'text' : 'password'}
                            value={apiKeys[provider]}
                            onChange={(e) => setApiKeys({ ...apiKeys, [provider]: e.target.value })}
                            placeholder={isConfigured ? '•••••••••••••••••••••••• (Saved in DPAPI - Enter new key to update)' : `Paste ${provider} API Key`}
                            className="w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-500/50"
                          />
                          <button
                            type="button"
                            onClick={() => setShowKeys({ ...showKeys, [provider]: !showKeys[provider] })}
                            className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
                          >
                            {showKeys[provider] ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        </div>

                        <button
                          onClick={() => void handleSaveCredential(provider)}
                          disabled={savingKey === provider || !apiKeys[provider].trim()}
                          className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-500 disabled:opacity-40 shadow-sm"
                        >
                          {savingKey === provider ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                          <span>Save Key</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* SECTION 2: Audio Perception & Speech-to-Text (STT) Engine */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2 border-b border-[#22242a] pb-2">
                  <div className="rounded-lg bg-emerald-500/10 p-1.5 text-emerald-400 border border-emerald-500/20">
                    <Mic size={16} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      2. Live Audio Perception & Speech-to-Text (STT) Engine
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Dedicated audio model for sub-second live interviewer speech transcription (separate from chat LLMs).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {AUDIO_STT_MODELS.map((item) => {
                    const isSelected = selectedSttModel === item.id;
                    const hasKey = credentialsStatus[item.provider as CredentialProvider];

                    return (
                      <label
                        key={item.id}
                        onClick={() => handleSttModelChange(item.id)}
                        className={`cursor-pointer flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                          isSelected
                            ? 'border-emerald-500/60 bg-[#141d17] shadow-lg shadow-emerald-950/20'
                            : 'border-[#252830] bg-[#141518] hover:border-[#353945]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white">{item.name}</span>
                            {isSelected && <Check size={14} className="text-emerald-400 shrink-0" />}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.2 text-[9px] font-medium text-emerald-300">
                              {item.badge}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">[{item.provider}]</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">{item.desc}</p>
                        </div>

                        <div className="mt-3 pt-2 border-t border-white/[0.04] flex items-center justify-between text-[10px]">
                          <span className={hasKey ? 'text-emerald-400 font-medium' : 'text-amber-400'}>
                            {hasKey ? '✓ Key Ready' : `⚠️ Needs ${item.provider} Key`}
                          </span>
                          <span className="text-slate-500 font-mono">{item.id}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: Profile & Identity */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-300 font-medium">Your Full Name</label>
                  <input
                    type="text"
                    value={profile.fullName}
                    onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                    placeholder="e.g. Alex Zhang"
                    className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 font-medium">Target Role & Level</label>
                  <input
                    type="text"
                    value={profile.targetRole}
                    onChange={(e) => setProfile({ ...profile, targetRole: e.target.value })}
                    placeholder="e.g. Staff Software Engineer (L6 / E6)"
                    className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium">Executive Bio & Background</label>
                <textarea
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  rows={3}
                  placeholder="Summary of your years of experience, core domains (e.g. Distributed Systems, Cloud, AI), and standout achievements..."
                  className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] p-3 text-xs text-white outline-none focus:border-blue-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-300 font-medium">Key Technologies & Core Skills</label>
                  <textarea
                    value={profile.skills}
                    onChange={(e) => setProfile({ ...profile, skills: e.target.value })}
                    rows={3}
                    placeholder="e.g. Rust, Go, TypeScript, Distributed Consensus (Raft/Paxos), Kafka, Postgres, Kubernetes..."
                    className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] p-3 text-xs text-white outline-none focus:border-blue-500/50"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 font-medium">Featured Signature Projects</label>
                  <textarea
                    value={profile.projects}
                    onChange={(e) => setProfile({ ...profile, projects: e.target.value })}
                    rows={3}
                    placeholder="e.g. Real-Time Payment Settlement Engine (50k TPS, sub-10ms), Multi-Region Cache Synchronization..."
                    className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] p-3 text-xs text-white outline-none focus:border-blue-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium">Custom Co-Pilot Instructions</label>
                <textarea
                  value={profile.customInstructions}
                  onChange={(e) => setProfile({ ...profile, customInstructions: e.target.value })}
                  rows={2}
                  placeholder="e.g. 'Answer like a Principal Engineer with trade-off matrices', 'Keep solutions in Python/Rust'..."
                  className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] p-3 text-xs text-white outline-none focus:border-blue-500/50"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleSaveProfile}
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition disabled:opacity-50"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>{savedSuccess ? 'Profile Saved!' : 'Save Profile'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: ⭐ STAR Behavioral Experience Matrix */}
          {activeTab === 'star' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-white">⭐ STAR Behavioral Experience Matrix</h3>
                  <p className="text-[11px] text-slate-400">
                    Pre-populate structured behavioral answers (Situation, Task, Action, Result) for Amazon LP & FAANG rounds.
                  </p>
                </div>
                <button
                  onClick={() => setShowAddStar(!showAddStar)}
                  className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 transition shadow-sm"
                >
                  <Plus size={13} />
                  <span>{showAddStar ? 'Cancel' : 'Add STAR Story'}</span>
                </button>
              </div>

              {/* Template Quick Loader */}
              <div className="rounded-xl border border-amber-500/20 bg-[#181612] p-3.5 space-y-2">
                <span className="text-[11px] font-semibold text-amber-300">💡 1-Click Load Proven FAANG STAR Templates:</span>
                <div className="flex flex-wrap gap-2 pt-1">
                  {STAR_TEMPLATES.map((t, idx) => (
                    <button
                      key={idx}
                      onClick={() => applyTemplate(t)}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20 transition text-left"
                    >
                      + {t.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Add STAR Form */}
              {showAddStar && (
                <div className="rounded-xl border border-amber-500/30 bg-[#181612] p-4 space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Story Title</label>
                      <input
                        type="text"
                        value={starTitle}
                        onChange={(e) => setStarTitle(e.target.value)}
                        placeholder="e.g. Distributed Cache Stampede Outage"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Target Company</label>
                      <input
                        type="text"
                        value={starCompany}
                        onChange={(e) => setStarCompany(e.target.value)}
                        placeholder="e.g. Amazon / Meta"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Leadership Principle</label>
                      <input
                        type="text"
                        value={starPrinciple}
                        onChange={(e) => setStarPrinciple(e.target.value)}
                        placeholder="e.g. Bias for Action, Dive Deep"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Situation</label>
                      <textarea
                        value={starSituation}
                        onChange={(e) => setStarSituation(e.target.value)}
                        rows={2}
                        placeholder="What was the context and challenge?"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] p-2 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Task</label>
                      <textarea
                        value={starTask}
                        onChange={(e) => setStarTask(e.target.value)}
                        rows={2}
                        placeholder="What was your specific responsibility?"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] p-2 text-xs text-white outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-medium">Action (Technical & Leadership)</label>
                    <textarea
                      value={starAction}
                      onChange={(e) => setStarAction(e.target.value)}
                      rows={3}
                      placeholder="What exact steps, architectures, and algorithms did you implement?"
                      className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] p-2 text-xs text-white outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Result (Metrics & Impact)</label>
                      <textarea
                        value={starResult}
                        onChange={(e) => setStarResult(e.target.value)}
                        rows={2}
                        placeholder="Quantifiable numbers (e.g. 85% load reduction, 99.99% uptime)..."
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] p-2 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Key Learnings</label>
                      <textarea
                        value={starLearnings}
                        onChange={(e) => setStarLearnings(e.target.value)}
                        rows={2}
                        placeholder="What insights did you gain?"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] p-2 text-xs text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      onClick={handleAddStarStory}
                      className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 transition"
                    >
                      Save STAR Story
                    </button>
                  </div>
                </div>
              )}

              {/* Story List */}
              <div className="space-y-3">
                {starStories.length === 0 && !showAddStar && (
                  <div className="rounded-xl border border-[#282a32] bg-[#16171a] p-8 text-center text-xs text-slate-500">
                    No STAR stories yet. Click a quick-fill template above or &ldquo;Add STAR Story&rdquo; to structure your interview wins!
                  </div>
                )}
                {starStories.map((story) => (
                  <div key={story.id} className="rounded-xl border border-[#282a32] bg-[#16171a] p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Award size={15} className="text-amber-400" />
                        <span className="text-xs font-bold text-white">{story.title}</span>
                        {story.leadershipPrinciple && (
                          <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                            {story.leadershipPrinciple}
                          </span>
                        )}
                        {story.targetCompany && (
                          <span className="text-[10px] text-slate-400">· {story.targetCompany}</span>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteStarStory(story.id)}
                        className="rounded p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 pt-1">
                      <div className="rounded bg-[#111214] p-2 border border-[#22242a]">
                        <strong className="text-slate-400">Situation:</strong> {story.situation}
                      </div>
                      <div className="rounded bg-[#111214] p-2 border border-[#22242a]">
                        <strong className="text-slate-400">Task:</strong> {story.task}
                      </div>
                      <div className="rounded bg-[#111214] p-2 border border-[#22242a] col-span-2">
                        <strong className="text-slate-400">Action:</strong> {story.action}
                      </div>
                      <div className="rounded bg-[#111214] p-2 border border-[#22242a] col-span-2 text-emerald-300">
                        <strong className="text-emerald-400">Result:</strong> {story.result}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Resume & Document RAG */}
          {activeTab === 'resume' && (
            <div className="space-y-5">
              {uploadMessage && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                  <CheckCircle2 size={15} />
                  <span>{uploadMessage}</span>
                </div>
              )}

              {/* Drag & Drop File Upload Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => void handleFileDrop(e)}
                className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
                  isDragging
                    ? 'border-blue-500 bg-blue-500/10 shadow-lg shadow-blue-500/20'
                    : 'border-[#2f3340] bg-[#141519] hover:border-blue-500/50 hover:bg-[#161820]'
                }`}
              >
                <div className="rounded-2xl bg-blue-500/10 p-3 text-blue-400 border border-blue-500/20 mb-2">
                  <UploadCloud size={28} />
                </div>
                <h4 className="text-xs font-bold text-white">Drag & Drop Resume, Notes, or Project Docs Here</h4>
                <p className="mt-1 text-[11px] text-slate-400 max-w-sm">
                  Drop your PDF, TXT, DOCX, Markdown, or JSON files. They will be automatically indexed into your local RAG knowledge base.
                </p>

                <label className="mt-3 cursor-pointer rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 transition shadow-md shadow-blue-600/20">
                  <span>Browse Files</span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.txt,.docx,.md,.json,.csv"
                    onChange={(e) => void handleFileInput(e)}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Raw Resume Text Input */}
              <div>
                <label className="text-xs text-slate-300 font-medium">Or Paste Plain Resume Text</label>
                <textarea
                  value={profile.resumeText}
                  onChange={(e) => setProfile({ ...profile, resumeText: e.target.value })}
                  rows={5}
                  placeholder="Paste plain text resume summary here..."
                  className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] p-3 text-xs text-white font-mono outline-none focus:border-blue-500/50"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold text-white">Ingested Knowledge Documents</h3>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-300 font-mono">
                    {documents.length} Indexed
                  </span>
                </div>
                <button
                  onClick={() => setShowAddDoc(!showAddDoc)}
                  className="flex items-center gap-1 rounded-lg bg-[#22252c] border border-[#333742] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2a2d36] transition"
                >
                  <Plus size={13} className="text-blue-400" />
                  <span>{showAddDoc ? 'Cancel' : 'Manual Entry'}</span>
                </button>
              </div>

              {showAddDoc && (
                <div className="rounded-xl border border-blue-500/30 bg-[#16171f] p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Document Title</label>
                      <input
                        type="text"
                        value={newDocTitle}
                        onChange={(e) => setNewDocTitle(e.target.value)}
                        placeholder="e.g. Distributed Consensus Design Doc"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Type</label>
                      <select
                        value={newDocType}
                        onChange={(e) => setNewDocType(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                      >
                        <option value="project">Project Deep Dive</option>
                        <option value="architecture">System Architecture Blueprint</option>
                        <option value="dsa">DSA & Algorithms Cheat Sheet</option>
                        <option value="resume">Resume Addendum</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-medium">Content</label>
                    <textarea
                      value={newDocContent}
                      onChange={(e) => setNewDocContent(e.target.value)}
                      rows={4}
                      placeholder="Paste key technical highlights, trade-offs, and metrics..."
                      className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      onClick={handleAddDocument}
                      className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 transition"
                    >
                      Save Document
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {documents.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-xl border border-[#282a32] bg-[#16171a] p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <FileText size={14} className="text-blue-400" />
                      <span className="font-semibold text-white">{doc.title}</span>
                      <span className="text-[10px] text-slate-400 font-mono">[{doc.docType}]</span>
                    </div>
                    <button
                      onClick={() => handleDeleteDocument(doc.id)}
                      className="rounded p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: Audio & Screen Capture Settings */}
          {activeTab === 'audio_screen' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-purple-500/20 bg-[#16151f] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-purple-300">
                  <Headphones size={15} />
                  <span>Dual-Stream Interview Audio Perception Engine</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  • 🎧 <strong>Interviewer Voice (Speaker Loopback):</strong> Captures audio output from Zoom, Google Meet, Teams, CoderPad via Windows WASAPI Loopback.
                  <br />• 🎙️ <strong>Candidate Voice (Microphone):</strong> Captures your microphone speech.
                  <br />• 🏷️ <strong>Live Diarization:</strong> Chronologically tags speaker turns (`[Interviewer]` vs `[Candidate]`).
                </p>
              </div>

              {/* Speech-to-Text (STT) Model Selection */}
              <div className="rounded-xl border border-[#22242a] bg-[#16171a] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Mic size={15} className="text-emerald-400" />
                  <span>Speech-to-Text (STT) Whisper Model Selection</span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  {AUDIO_STT_MODELS.map((item) => {
                    const isSelected = selectedSttModel === item.id;
                    const hasKey = credentialsStatus[item.provider as CredentialProvider];

                    return (
                      <label
                        key={item.id}
                        onClick={() => handleSttModelChange(item.id)}
                        className={`cursor-pointer flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                          isSelected
                            ? 'border-emerald-500/60 bg-[#141d17] shadow-lg shadow-emerald-950/20'
                            : 'border-[#252830] bg-[#141518] hover:border-[#353945]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white">{item.name}</span>
                            {isSelected && <Check size={14} className="text-emerald-400 shrink-0" />}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.2 text-[9px] font-medium text-emerald-300">
                              {item.badge}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">[{item.provider}]</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">{item.desc}</p>
                        </div>

                        <div className="mt-3 pt-2 border-t border-white/[0.04] flex items-center justify-between text-[10px]">
                          <span className={hasKey ? 'text-emerald-400 font-medium' : 'text-amber-400'}>
                            {hasKey ? '✓ Key Ready' : `⚠️ Needs ${item.provider} Key`}
                          </span>
                          <span className="text-slate-500 font-mono">{item.id}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#22242a] bg-[#16171a] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Monitor size={15} className="text-sky-400" />
                  <span>Screen OCR & Vision Capture Settings</span>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <label className="text-xs text-slate-300">OCR Scan Interval:</label>
                  <select
                    value={ocrInterval}
                    onChange={(e) => setOcrInterval(e.target.value)}
                    className="rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1 text-xs text-white outline-none"
                  >
                    <option value="2">Every 2 seconds (Fastest)</option>
                    <option value="3">Every 3 seconds (Balanced - Recommended)</option>
                    <option value="5">Every 5 seconds (Low CPU)</option>
                  </select>
                </div>
              </div>

              {/* HUD Answer Font Size Control */}
              <div className="rounded-xl border border-[#22242a] bg-[#16171a] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Type size={15} className="text-blue-400" />
                    <span>Stealth HUD Answer Font Size</span>
                  </div>
                  <span className="rounded-full bg-blue-500/15 border border-blue-500/30 px-2.5 py-0.5 text-xs font-mono font-bold text-blue-300">
                    {hudFontSize}px
                  </span>
                </div>

                <p className="text-[11px] text-slate-400">
                  Increase or decrease the font size of generated answers inside the HUD overlay to optimize readability during live calls.
                </p>

                {/* Preset Buttons */}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {[
                    { label: 'Small', size: 11, desc: 'Compact' },
                    { label: 'Medium', size: 13, desc: 'Default' },
                    { label: 'Large', size: 15, desc: 'High Legibility' },
                    { label: 'Extra Large', size: 18, desc: 'Ultra Clear' },
                  ].map((p) => {
                    const isSelected = hudFontSize === p.size;
                    return (
                      <button
                        key={p.size}
                        type="button"
                        onClick={() => handleHudFontSizeChange(p.size)}
                        className={`flex flex-col items-center justify-center rounded-lg border py-2 px-1 transition-all ${
                          isSelected
                            ? 'border-blue-500 bg-blue-600/20 text-white shadow-md shadow-blue-950/30'
                            : 'border-[#282a32] bg-[#141518] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        }`}
                      >
                        <span className="text-xs font-semibold">{p.label}</span>
                        <span className="text-[10px] opacity-75 font-mono">{p.size}px</span>
                      </button>
                    );
                  })}
                </div>

                {/* Slider for fine adjustment */}
                <div className="flex items-center gap-3 pt-2">
                  <span className="text-[11px] text-slate-400 font-mono">10px</span>
                  <input
                    type="range"
                    min="10"
                    max="22"
                    step="1"
                    value={hudFontSize}
                    onChange={(e) => handleHudFontSizeChange(parseInt(e.target.value, 10))}
                    className="flex-1 accent-blue-500 h-1.5 bg-[#282a32] rounded-lg cursor-pointer"
                  />
                  <span className="text-[11px] text-slate-400 font-mono">22px</span>
                </div>

                {/* Live Preview Box */}
                <div className="mt-2 rounded-lg border border-white/10 bg-black/40 p-3 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">HUD Answer Preview:</span>
                  <div
                    className="text-slate-100 font-normal leading-relaxed select-none"
                    style={{ fontSize: `${hudFontSize}px` }}
                  >
                    “Basically, `@RequestParam` reads values directly from the query string and binds them to controller parameters. By default it is required, but I make it optional with `required = false`.”
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Help & Guide */}
          {activeTab === 'guide' && (
            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="rounded-xl border border-indigo-500/30 bg-[#161726] p-4 space-y-2">
                <h3 className="font-bold text-white text-sm">Ace Your Technical & Behavioral Interviews</h3>
                <p className="text-[11px] text-slate-300">
                  CrackIt AI runs invisibly as a stealth HUD overlay over Zoom, Google Meet, Microsoft Teams, CoderPad, or LeetCode.
                </p>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl border border-[#22242a] bg-[#16171a] p-3.5 space-y-1">
                  <span className="font-semibold text-white">1. Global Shortcut & Stealth Mode</span>
                  <p className="text-[11px] text-slate-400">
                    Press <strong>Alt+Shift+I</strong> or <strong>Alt+I</strong> anywhere to toggle the HUD. Stealth Mode uses Windows capture exclusion so screen shares never see the assistant.
                  </p>
                </div>

                <div className="rounded-xl border border-[#22242a] bg-[#16171a] p-3.5 space-y-1">
                  <span className="font-semibold text-white">2. Dual-Stream Audio & Auto-Assist</span>
                  <p className="text-[11px] text-slate-400">
                    Turn ON Interviewer Audio and Auto-Assist. As soon as the interviewer finishes speaking, speculative answers automatically stream onto your screen.
                  </p>
                </div>

                <div className="rounded-xl border border-[#22242a] bg-[#16171a] p-3.5 space-y-1">
                  <span className="font-semibold text-white">3. Multimodal Screen Vision</span>
                  <p className="text-[11px] text-slate-400">
                    Click <strong>Solve Code</strong> or <strong>Vision</strong> in the HUD. The AI ingests the exact code editor, diagram, or whiteboard on your screen.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
