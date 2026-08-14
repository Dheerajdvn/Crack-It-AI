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
  Info,
  KeyRound,
  Loader2,
  Mic,
  Monitor,
  Plus,
  Save,
  Trash2,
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

const PROVIDER_MODELS: Record<CredentialProvider, { id: string; name: string; desc: string }[]> = {
  GEMINI: [
    { id: 'gemini-3.7-flash', name: 'Gemini 3.7 Flash', desc: 'State-of-the-art multimodal vision & reasoning (Recommended)' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', desc: 'Ultra-fast low latency inference' },
    { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', desc: 'Deep architectural reasoning & system design' },
  ],
  GROQ: [
    { id: 'llama-3.3-70b-versatile', name: 'LLaMA 3.3 70B Versatile', desc: '300+ tokens/sec lightning speed (Ideal for Live Calls)' },
    { id: 'deepseek-r1-distill-llama-70b', name: 'DeepSeek R1 Distill 70B', desc: 'High-level mathematical & coding reasoning' },
    { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B (32k)', desc: 'Large context window fast analysis' },
  ],
  OPENAI: [
    { id: 'gpt-5.4', name: 'GPT-5.4', desc: 'Next-gen flagship multimodal intelligence' },
    { id: 'gpt-4o', name: 'GPT-4o (Omni)', desc: 'Flagship multimodal vision & reasoning' },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini', desc: 'Fast, lightweight and cost effective' },
  ],
  ANTHROPIC: [
    { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', desc: 'Top-tier code generation and architecture (Recommended)' },
    { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet v2', desc: 'Nuanced reasoning & precision writing' },
    { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', desc: 'Ultra-responsive real-time assistance' },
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
    return (localStorage.getItem('mypersonalai_default_provider') as CredentialProvider) || 'GEMINI';
  });
  const [selectedModels, setSelectedModels] = useState<Record<CredentialProvider, string>>(() => {
    return {
      GEMINI: localStorage.getItem('mypersonalai_model_GEMINI') || 'gemini-3.7-flash',
      GROQ: localStorage.getItem('mypersonalai_model_GROQ') || 'llama-3.3-70b-versatile',
      OPENAI: localStorage.getItem('mypersonalai_model_OPENAI') || 'gpt-5.4',
      ANTHROPIC: localStorage.getItem('mypersonalai_model_ANTHROPIC') || 'claude-sonnet-5',
    };
  });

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

  // Audio settings
  const [sttProvider, setSttProvider] = useState<'GROQ' | 'OPENAI'>('GROQ');
  const [ocrInterval, setOcrInterval] = useState('3');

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

  const handleSaveCredential = async (provider: CredentialProvider) => {
    const key = apiKeys[provider].trim();
    if (!key) return;

    setSavingKey(provider);
    setError(null);
    try {
      await invoke('save_provider_credential', { provider, apiKey: key });
      await loadCredentialsStatus();
      setApiKeys((prev) => ({ ...prev, [provider]: '' }));
      setKeySavedMessage(`${provider} API key securely saved to Windows Credential Manager!`);
      setTimeout(() => setKeySavedMessage(null), 3000);
      if (onCredentialsUpdated) onCredentialsUpdated();
    } catch (err) {
      setError(typeof err === 'string' ? err : `Failed to save ${provider} API key`);
    } finally {
      setSavingKey(null);
    }
  };

  const handleModelChange = (provider: CredentialProvider, modelId: string) => {
    const next = { ...selectedModels, [provider]: modelId };
    setSelectedModels(next);
    localStorage.setItem(`mypersonalai_model_${provider}`, modelId);
  };

  const handleDefaultProviderChange = (provider: CredentialProvider) => {
    setDefaultProvider(provider);
    localStorage.setItem('mypersonalai_default_provider', provider);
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
            <span>Audio & Screen Settings</span>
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
            <div className="space-y-4">
              <div className="rounded-xl border border-[#2a2e38] bg-[#16171b] p-4 text-xs space-y-2">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <Info size={15} className="text-blue-400" />
                  <span>Why multiple AI providers? How do API keys work?</span>
                </div>
                <p className="text-slate-400 leading-relaxed text-[11px]">
                  • <strong>You only need ONE API key</strong> to use the entire application (Google Gemini is recommended to start).
                  <br />• <strong>Google Gemini:</strong> Multimodal image understanding & free tier availability.
                  <br />• <strong>Groq Cloud:</strong> Ultra-fast (300+ tokens/sec) LLaMA models & sub-second speech transcription for live video calls.
                  <br />• <strong>Anthropic Claude:</strong> Top-tier software architecture and nuanced coding.
                  <br />• <strong>OpenAI:</strong> GPT-5.4 / GPT-4o intelligence and reasoning models.
                </p>
              </div>

              {/* Primary Active Provider Selection */}
              <div className="rounded-xl border border-[#2a2e38] bg-[#16171b] p-3.5 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-white">Primary Default AI Engine</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    This model is automatically used for 1-click HUD meeting assistance and new chat creation.
                  </p>
                </div>
                <select
                  value={defaultProvider}
                  onChange={(e) => handleDefaultProviderChange(e.target.value as CredentialProvider)}
                  className="rounded-lg border border-[#2f3340] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none cursor-pointer"
                >
                  <option value="GEMINI">Google Gemini</option>
                  <option value="GROQ">Groq Cloud (Ultra-Fast)</option>
                  <option value="OPENAI">OpenAI</option>
                  <option value="ANTHROPIC">Anthropic Claude</option>
                </select>
              </div>

              {/* Provider Key Configurations */}
              {(['GEMINI', 'GROQ', 'OPENAI', 'ANTHROPIC'] as CredentialProvider[]).map((provider) => {
                const isConfigured = credentialsStatus[provider];
                const isSelectedDefault = defaultProvider === provider;
                const models = PROVIDER_MODELS[provider];

                return (
                  <div
                    key={provider}
                    className={`rounded-xl border p-4 transition-all ${
                      isSelectedDefault
                        ? 'border-blue-500/50 bg-[#161922]'
                        : isConfigured
                        ? 'border-[#2a2e38] bg-[#16171a]'
                        : 'border-[#22242a] bg-[#131417] opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">{provider}</span>
                        {isSelectedDefault && (
                          <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[10px] font-semibold text-blue-400 border border-blue-500/30">
                            Active Default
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

                      {/* Model Selector */}
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400">Model:</span>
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
                        className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-500 disabled:opacity-40"
                      >
                        {savingKey === provider ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                        <span>Save Key</span>
                      </button>
                    </div>
                  </div>
                );
              })}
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
                    placeholder="e.g. Senior Staff Distributed Systems Engineer"
                    className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium">Primary Tech Stack & Core Competencies</label>
                <input
                  type="text"
                  value={profile.skills}
                  onChange={(e) => setProfile({ ...profile, skills: e.target.value })}
                  placeholder="e.g. Rust, Go, Java, Distributed Consensus (Raft/Paxos), Kafka, Kubernetes, PostgreSQL"
                  className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium">Flagship Projects & Architectures</label>
                <textarea
                  value={profile.projects}
                  onChange={(e) => setProfile({ ...profile, projects: e.target.value })}
                  rows={3}
                  placeholder="e.g. Built high-throughput transaction ledger processing 100k TPS with sub-5ms P99 latency."
                  className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium">Custom Answer Instructions & Persona</label>
                <textarea
                  value={profile.customInstructions}
                  onChange={(e) => setProfile({ ...profile, customInstructions: e.target.value })}
                  rows={2}
                  placeholder="e.g. Speak with confidence. Emphasize trade-offs, scalability, and operational metrics."
                  className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#16171a] px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleSaveProfile}
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-blue-500 transition disabled:opacity-50"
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
                  <h3 className="text-xs font-semibold text-white">STAR Behavioral & Leadership Matrix</h3>
                  <p className="text-[11px] text-slate-400">
                    Structure your past wins using Situation-Task-Action-Result. AI grounds behavioral questions in your real stories.
                  </p>
                </div>
                <button
                  onClick={() => setShowAddStar(!showAddStar)}
                  className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 transition"
                >
                  <Plus size={13} />
                  <span>{showAddStar ? 'Cancel' : 'Add STAR Story'}</span>
                </button>
              </div>

              {/* Starter Templates */}
              <div className="rounded-xl border border-[#282a32] bg-[#16171a] p-3 space-y-2">
                <span className="text-[11px] font-semibold text-slate-300">Quick-Fill Interview Templates:</span>
                <div className="flex gap-2 flex-wrap">
                  {STAR_TEMPLATES.map((tpl, i) => (
                    <button
                      key={i}
                      onClick={() => applyTemplate(tpl)}
                      className="text-[11px] text-left rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-amber-300 hover:bg-amber-500/20 transition"
                    >
                      ⚡ {tpl.title} ({tpl.leadershipPrinciple})
                    </button>
                  ))}
                </div>
              </div>

              {/* Add STAR Form */}
              {showAddStar && (
                <div className="rounded-xl border border-amber-500/30 bg-[#16171f] p-4 space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Story Title</label>
                      <input
                        type="text"
                        value={starTitle}
                        onChange={(e) => setStarTitle(e.target.value)}
                        placeholder="e.g. Distributed Database Migration"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Target Company</label>
                      <input
                        type="text"
                        value={starCompany}
                        onChange={(e) => setStarCompany(e.target.value)}
                        placeholder="e.g. Amazon / Meta / Google"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-300 font-medium">Principle / Competency</label>
                      <input
                        type="text"
                        value={starPrinciple}
                        onChange={(e) => setStarPrinciple(e.target.value)}
                        placeholder="e.g. Bias for Action / Dive Deep"
                        className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-medium">Situation (High Stakes & Context)</label>
                    <textarea
                      value={starSituation}
                      onChange={(e) => setStarSituation(e.target.value)}
                      rows={2}
                      placeholder="What was the problem and business impact?"
                      className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-medium">Task (Your Objective)</label>
                    <textarea
                      value={starTask}
                      onChange={(e) => setStarTask(e.target.value)}
                      rows={2}
                      placeholder="What specific responsibility did you take on?"
                      className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-medium">Action (Technical & Leadership Steps)</label>
                    <textarea
                      value={starAction}
                      onChange={(e) => setStarAction(e.target.value)}
                      rows={3}
                      placeholder="What architectural, engineering, and team actions did you lead?"
                      className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-medium">Result (Quantifiable Impact & Metrics)</label>
                    <textarea
                      value={starResult}
                      onChange={(e) => setStarResult(e.target.value)}
                      rows={2}
                      placeholder="e.g. 85% latency reduction, $1.2M annual cloud savings, zero outage downtime."
                      className="mt-1 w-full rounded-lg border border-[#282a32] bg-[#111214] px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      onClick={() => setShowAddStar(false)}
                      className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                    >
                      Cancel
                    </button>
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
            <div className="space-y-4">
              <div>
                <label className="text-xs text-slate-300 font-medium">Full Raw Resume Text</label>
                <p className="text-[11px] text-slate-400">Paste your raw resume text to ground conversation context.</p>
                <textarea
                  value={profile.resumeText}
                  onChange={(e) => setProfile({ ...profile, resumeText: e.target.value })}
                  rows={7}
                  placeholder="Paste your plain text resume here..."
                  className="mt-2 w-full rounded-lg border border-[#282a32] bg-[#16171a] p-3 text-xs text-white font-mono outline-none focus:border-blue-500/50"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <h3 className="text-xs font-semibold text-white">Ingested Knowledge Documents</h3>
                <button
                  onClick={() => setShowAddDoc(!showAddDoc)}
                  className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 transition"
                >
                  <Plus size={13} />
                  <span>{showAddDoc ? 'Cancel' : 'Add Document'}</span>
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
                    <div>
                      <span className="font-semibold text-white">{doc.title}</span>
                      <span className="ml-2 text-[10px] text-slate-400 font-mono">[{doc.docType}]</span>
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
            <div className="space-y-3.5">
              <div className="rounded-xl border border-purple-500/20 bg-[#16151f] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-purple-300">
                  <Headphones size={15} />
                  <span>Dual-Stream Interview Audio Engine (Microphone + Speaker Loopback)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  • 🎧 <strong>Interviewer Voice (Speaker Loopback):</strong> Captures audio output from Zoom, Google Meet, Teams, CoderPad via Windows WASAPI Loopback.
                  <br />• 🎙️ <strong>Candidate Voice (Microphone):</strong> Captures your microphone speech.
                  <br />• 🏷️ <strong>Live Diarization:</strong> Chronologically tags speaker turns (`[Interviewer]` vs `[Candidate]`).
                </p>
              </div>

              <div className="rounded-xl border border-[#22242a] bg-[#16171a] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Mic size={15} className="text-emerald-400" />
                  <span>Speech-to-Text (STT) Model Selection</span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label
                    onClick={() => setSttProvider('GROQ')}
                    className={`cursor-pointer flex flex-col rounded-xl border p-3 transition-all ${
                      sttProvider === 'GROQ'
                        ? 'border-emerald-500/40 bg-[#161b18]'
                        : 'border-[#22242a] bg-[#141518] hover:border-[#2f323a]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Groq Whisper Large v3 Turbo</span>
                      {sttProvider === 'GROQ' && <Check size={13} className="text-emerald-400" />}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1">
                      Sub-100ms ultra-low latency transcription. Ideal for live interview calls.
                    </span>
                  </label>

                  <label
                    onClick={() => setSttProvider('OPENAI')}
                    className={`cursor-pointer flex flex-col rounded-xl border p-3 transition-all ${
                      sttProvider === 'OPENAI'
                        ? 'border-emerald-500/40 bg-[#161b18]'
                        : 'border-[#22242a] bg-[#141518] hover:border-[#2f323a]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">OpenAI Whisper-1</span>
                      {sttProvider === 'OPENAI' && <Check size={13} className="text-emerald-400" />}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1">
                      Official OpenAI Speech-to-Text model. High accuracy across 99+ languages.
                    </span>
                  </label>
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
            </div>
          )}

          {/* TAB 5: Help & Guide */}
          {activeTab === 'guide' && (
            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="rounded-xl border border-indigo-500/30 bg-[#161726] p-4 space-y-2">
                <h3 className="font-bold text-white text-sm">Ace Your Technical & Behavioral Interviews</h3>
                <p className="text-[11px] text-slate-300">
                  MyPersonalAI runs invisibly as a stealth HUD overlay over Zoom, Google Meet, Microsoft Teams, CoderPad, or LeetCode.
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
