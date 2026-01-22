
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  FileText, 
  Sparkles, 
  ChevronRight, 
  Lightbulb, 
  CheckCircle2, 
  Target, 
  Download, 
  Plus, 
  Mic, 
  Search, 
  BookOpen,
  Link as LinkIcon,
  AlertCircle,
  Upload,
  FileUp,
  Brain,
  Bookmark,
  BarChart3,
  ChevronDown,
  Layers,
  File,
  X,
  Zap,
  TestTube,
  Rocket,
  ArrowRight
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { motion, AnimatePresence } from "framer-motion";

// --- Configuration & Constants ---
const MODEL_NAME = 'gemini-3-pro-preview';

type TabType = 'text' | 'file' | 'audio';

interface Evidence {
  id: string;
  text: string;
  source: string;
}

interface Insight {
  id: string;
  title: string;
  description: string;
  confidence: string;
  evidenceIds: string[];
  logicChain: string;
  strategicValue: string;
  validationMetrics: string;
  theoryName?: string;
}

type OpportunityType = '设计机会' | '研究问题' | '下一步建议' | '潜在产品功能' | '市场验证假设' | '商业化策略';

interface Opportunity {
  type: OpportunityType;
  title: string;
  description: string;
  actionableStep: string;
}

interface CanvasData {
  evidence: Evidence[];
  insights: Insight[];
  opportunities: Opportunity[];
  summary: string;
}

const EXAMPLE_DATA = `受访者信息
姓名：Jason（化名）
年龄：31
职业：互联网产品经理（偏增长 / 平台方向）
使用设备：Pixel 8 Pro / MacBook
使用频率：几乎每天（工作 + 生活）
使用场景：信息检索、方案调研、轻量学习、日常问题解决

Interviewer：
你大概是什么时候开始用 Google 的 AI Mode 的？

Jason：
大概是开放测试没多久我就开始用了。我平时就很依赖 Google 搜索，所以一看到它把 AI 融进搜索，就挺想试的。

Interviewer：
你最初是抱着什么期待去用的？

Jason：
老实说，一开始我以为就是“搜索 + 聊天机器人”。
但用了几次之后，我发现它更像是在“帮我拆问题”，而不是直接给答案。

Interviewer：
能具体说说吗？

Jason：
比如我问：“现在做 AI 产品还值不值得入局？”
传统搜索会给我一堆文章、观点合集。
但 AI Mode 会先帮我把问题拆成几个维度，比如市场、技术成熟度、竞争格局，然后再分别给我一些方向。
我不是在找一个“正确答案”，而是在整理思路，这点差别挺大的。

Interviewer：
那你会把它当成 ChatGPT 的替代吗？

Jason：
不会。
我更愿意把它当成“增强版搜索”，而不是“对话 AI”。
ChatGPT 更像是一个能陪我深入思考的对象，而 AI Mode 更像是一个非常聪明、但始终站在“信息侧”助手。

Interviewer：
你觉得它更像工具，还是更像一个有人格的存在？

Jason：
工具感还是很强的。
它不太会主动带节奏，也不会试图表达观点。
它更像一个冷静的研究助理，不太会越界。
但说实话，有时候我反而希望它能“多一点主观”。

Interviewer：
怎么说？

Jason：
比如我问一个偏判断的问题，它往往会列很多角度，但不会明确告诉我“哪条路更值得走”。
理性是好事，但在做决策的时候，有时我希望它能帮我压缩选项，而不是铺开。

Interviewer：
和传统搜索比，你觉得最大的变化是什么？

Jason：
我不再需要自己拼逻辑了。
以前是我点十个链接，自己在脑子里整合。
现在是它先帮我把结构搭出来，我再决定往哪走。
那种认知负担明显下降。

Interviewer：
如果未来可以改进，你最希望它变成什么样？

Jason：
我希望它能感知我现在的“认知状态”。
比如我是探索阶段、决策阶段，还是只是随便看看。
不同阶段它应该给我不同密度的信息。
如果能做到这一点，我会非常依赖它。`;

// --- Helpers ---
async function callWithRetry(fn: () => Promise<any>, retries = 3, delay = 1000): Promise<any> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries <= 0) throw error;
    await new Promise(resolve => setTimeout(resolve, delay));
    return callWithRetry(fn, retries - 1, delay * 2);
  }
}

// --- UI Components ---

const Header = () => (
  <header className="border-b border-gray-100 bg-white sticky top-0 z-50 px-8 py-4 flex items-center justify-between shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-black shadow-sm">IC</div>
      <h1 className="text-lg font-bold tracking-tight text-gray-900">Insight Canvas <span className="text-[9px] font-bold text-indigo-400 ml-2 px-1.5 py-0.5 border border-indigo-50 rounded-full uppercase tracking-widest">v0.5 Strategic</span></h1>
    </div>
    <div className="flex items-center gap-4">
      <button className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors">方法论库</button>
      <button className="text-sm font-bold px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-sm">
        <Plus size={16} /> 新建画布
      </button>
    </div>
  </header>
);

const Loader = ({ stage }: { stage: number }) => {
  const stages = [
    "解析原始语料，过滤无关杂讯...",
    "识别核心命题与潜在心智模型...",
    "深度提炼结构化洞察与认知路径...",
    "正在构思具备战略壁垒的商业机会..."
  ];

  return (
    <div className="flex flex-col items-center justify-center h-[70vh] text-center px-4">
      <motion.div
        animate={{ scale: [1, 1.05, 1], rotate: [0, 90, 180, 270, 360], borderRadius: ["24%", "50%", "24%"] }}
        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        className="w-16 h-16 bg-indigo-50 border-2 border-indigo-500 rounded-xl mb-6 flex items-center justify-center"
      >
        <Sparkles className="text-indigo-600" size={28} />
      </motion.div>
      <motion.h2 key={stage} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-xl font-bold text-gray-800 tracking-tight">
        {stages[stage]}
      </motion.h2>
    </div>
  );
};

const ConnectionLines = ({ 
  activeInsight, 
  evidenceRefs, 
  insightRefs 
}: { 
  activeInsight: Insight | null, 
  evidenceRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>, 
  insightRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>
}) => {
  const [lines, setLines] = useState<{ d: string, id: string }[]>([]);

  useEffect(() => {
    if (!activeInsight) {
      setLines([]);
      return;
    }

    const updateLines = () => {
      const insightEl = insightRefs.current[activeInsight.id];
      if (!insightEl) return;

      const insightRect = insightEl.getBoundingClientRect();
      const newLines = activeInsight.evidenceIds.map(evId => {
        const evidenceEl = evidenceRefs.current[evId];
        if (!evidenceEl) return null;

        const evidenceRect = evidenceEl.getBoundingClientRect();
        const startX = evidenceRect.right;
        const startY = evidenceRect.top + evidenceRect.height / 2;
        const endX = insightRect.left; 
        const endY = insightRect.top + 50; 

        const dist = Math.abs(endX - startX);
        const cp1x = startX + dist / 2.5;
        const cp2x = endX - dist / 2.5;

        return {
          id: evId,
          d: `M ${startX} ${startY} C ${cp1x} ${startY}, ${cp2x} ${endY}, ${endX} ${endY}`
        };
      }).filter(Boolean) as { d: string, id: string }[];

      setLines(newLines);
    };

    updateLines();
    const handler = () => requestAnimationFrame(updateLines);
    window.addEventListener('resize', handler);
    window.addEventListener('scroll', handler, true);
    return () => {
      window.removeEventListener('resize', handler);
      window.removeEventListener('scroll', handler, true);
    };
  }, [activeInsight, evidenceRefs, insightRefs]);

  return (
    <svg className="fixed inset-0 pointer-events-none z-20 overflow-visible">
      <AnimatePresence>
        {lines.map(line => (
          <motion.path
            key={line.id}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 0.4 }}
            exit={{ opacity: 0 }}
            d={line.d}
            fill="none"
            stroke="#6366f1"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        ))}
      </AnimatePresence>
    </svg>
  );
};

/**
 * OpportunityItem component to display strategic opportunities.
 * Defined outside of App to resolve TypeScript key prop issues and improve performance.
 */
const OpportunityItem = ({ opp }: { opp: Opportunity }) => {
  const getIcon = () => {
    switch (opp.type) {
      case '潜在产品功能': return <Zap size={18} />;
      case '市场验证假设': return <TestTube size={18} />;
      case '商业化策略': return <Rocket size={18} />;
      case '设计机会': return <Lightbulb size={18} />;
      case '研究问题': return <Search size={18} />;
      default: return <CheckCircle2 size={18} />;
    }
  };

  const getColors = () => {
    switch (opp.type) {
      case '潜在产品功能': return 'bg-indigo-50 text-indigo-600 border-indigo-100';
      case '市场验证假设': return 'bg-purple-50 text-purple-600 border-purple-100';
      case '商业化策略': return 'bg-rose-50 text-rose-600 border-rose-100';
      case '设计机会': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      default: return 'bg-slate-50 text-slate-600 border-slate-100';
    }
  };

  return (
    <div className="group bg-white rounded-[16px] border border-[rgba(0,0,0,0.06)] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition-all hover:shadow-[0_4px_16px_rgba(0,0,0,0.04)]">
      <div className="flex gap-4">
        <div className={`flex-shrink-0 w-10 h-10 rounded-xl border flex items-center justify-center ${getColors()}`}>
          {getIcon()}
        </div>
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <span className={`text-[11px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border ${getColors()}`}>
              {opp.type}
            </span>
          </div>
          <h4 className="text-[20px] font-bold text-gray-900 tracking-tight leading-tight">
            {opp.title}
          </h4>
          <p className="text-[14px] text-gray-600 leading-[1.6]">
            {opp.description}
          </p>
          <div className="bg-[#F7F8FA] rounded-xl p-3 border border-gray-100">
            <div className="flex items-center gap-1.5 mb-1 text-[11px] font-bold text-gray-400 uppercase tracking-widest">
              <ArrowRight size={12} strokeWidth={3} /> Next Step Action
            </div>
            <p className="text-[13px] text-gray-800 font-bold">
              {opp.actionableStep}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const [activeTab, setActiveTab] = useState<TabType>('text');
  const [input, setInput] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [canvasData, setCanvasData] = useState<CanvasData | null>(null);
  const [selectedInsightId, setSelectedInsightId] = useState<string | null>(null);
  const [hoveredInsightId, setHoveredInsightId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const evidenceRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const insightRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processResearch = async (textToProcess: string) => {
    if (!textToProcess.trim()) return;
    
    setLoading(true);
    setLoadingStage(0);
    setCanvasData(null);
    setSelectedInsightId(null);
    setHoveredInsightId(null);
    setError(null);
    
    const timer = setInterval(() => {
      setLoadingStage(prev => (prev < 3 ? prev + 1 : prev));
    }, 1800);

    try {
      const result = await callWithRetry(async () => {
        // ALWAYS use named parameter { apiKey: process.env.API_KEY }
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: `以下是访谈记录，请分析并提取专家级洞察。特别关注战略路径的可落地性：\n\n${textToProcess}`,
          config: {
            systemInstruction: `你是一位顶级战略 UX 专家。请输出高度解构的 JSON。
            
            对于 Insights 部分：
            - theoryName: 必须使用纯中文的学术理论名称（如：维果茨基脚手架理论、分布式认知等）。词语极其精炼，必须保证在一行内展示。
            - confidence: 请使用“极高”、“显著”、“一般”等中文。
            
            对于 Opportunities 部分，生成：'潜在产品功能', '市场验证假设', '商业化策略', '设计机会', '研究问题'。
            
            每个 Opportunity 必须包含：
            - type: 以上类别之一。
            - title: 有冲击力的建议标题。
            - description: 解释原因。
            - actionableStep: 具体的一步建议。`,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                evidence: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: { id: { type: Type.STRING }, text: { type: Type.STRING }, source: { type: Type.STRING } },
                    required: ["id", "text", "source"]
                  }
                },
                insights: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      theoryName: { type: Type.STRING },
                      description: { type: Type.STRING },
                      logicChain: { type: Type.STRING },
                      strategicValue: { type: Type.STRING },
                      validationMetrics: { type: Type.STRING },
                      confidence: { type: Type.STRING },
                      evidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } }
                    },
                    required: ["id", "title", "theoryName", "description", "logicChain", "strategicValue", "validationMetrics", "confidence", "evidenceIds"]
                  }
                },
                opportunities: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: { 
                      type: { type: Type.STRING }, 
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      actionableStep: { type: Type.STRING }
                    },
                    required: ["type", "title", "description", "actionableStep"]
                  }
                },
                summary: { type: Type.STRING }
              },
              required: ["evidence", "insights", "opportunities", "summary"]
            }
          }
        });
        // Access .text property directly
        return JSON.parse(response.text || '{}') as CanvasData;
      });

      setCanvasData(result);
    } catch (err: any) {
      setError("分析引擎繁忙，请稍后再试。");
    } finally {
      clearInterval(timer);
      setLoading(false);
    }
  };

  const activeInsightId = hoveredInsightId || selectedInsightId;
  const activeInsight = useMemo(() => 
    canvasData?.insights.find(i => i.id === activeInsightId) || null
  , [canvasData, activeInsightId]);

  return (
    <div className="min-h-screen bg-[#FDFDFF] text-gray-900 font-sans selection:bg-indigo-100">
      <Header />
      
      {canvasData && (
        <ConnectionLines 
          activeInsight={activeInsight} 
          evidenceRefs={evidenceRefs} 
          insightRefs={insightRefs}
        />
      )}

      <main className="max-w-[1440px] mx-auto px-8 py-8 relative z-10">
        {!canvasData && !loading && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl mx-auto py-12">
            <div className="text-center mb-12">
              <h2 className="text-[48px] font-black tracking-tight mb-4 text-gray-900 leading-tight">
                快速获取用户观点<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">洞察结论</span>
              </h2>
              <p className="text-[18.6px] text-gray-500 font-medium">定性调研的结构化跃迁：从语料到理论，从感性到决策。</p>
            </div>

            <div className="bg-white rounded-[24px] shadow-xl shadow-indigo-100/30 border border-gray-100 overflow-hidden">
              <div className="px-8 pt-8 flex items-center justify-between border-b border-gray-50 pb-2">
                <div className="flex gap-2">
                  {[{ id: 'text', icon: FileText, label: '语料输入' }, { id: 'file', icon: FileUp, label: '附件上传' }].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as TabType)}
                      className={`flex items-center gap-2 px-6 py-3 text-sm font-bold transition-all border-b-2 ${
                        activeTab === tab.id ? 'text-indigo-600 border-indigo-600' : 'text-gray-300 border-transparent'
                      }`}
                    >
                      <tab.icon size={16} />
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button onClick={() => setInput(EXAMPLE_DATA)} className="text-xs font-bold text-indigo-500 hover:text-indigo-700 underline underline-offset-4">加载深度访谈案例</button>
              </div>

              <div className="p-8">
                {activeTab === 'text' && (
                  <textarea 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="在此输入访谈转文字内容..."
                    className="w-full h-80 resize-none border-none focus:ring-0 text-[18.6px] text-gray-700 leading-relaxed placeholder:text-gray-200"
                  />
                )}
                {activeTab === 'file' && (
                  <div className="h-80 flex flex-col items-center justify-center border-2 border-dashed border-gray-100 rounded-2xl bg-gray-50/30 group hover:border-indigo-200 transition-all cursor-pointer">
                    <Upload size={32} className="text-gray-300 mb-2" />
                    <p className="text-sm font-bold text-gray-400">点击上传调研文件</p>
                  </div>
                )}
              </div>

              <div className="p-8 bg-gray-50/50 flex justify-end border-t border-gray-50">
                <button onClick={() => processResearch(input)} disabled={!input.trim()}
                  className="flex items-center gap-2 px-10 py-4 bg-indigo-600 text-white rounded-xl font-bold text-base hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all disabled:opacity-50"
                >
                  <Sparkles size={20} /> 执行深度解构
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {loading && <Loader stage={loadingStage} />}

        <AnimatePresence>
          {canvasData && !loading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-10">
              {/* Toolbar */}
              <div className="flex items-end justify-between px-1">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Layers size={16} className="text-indigo-600" />
                    <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">Research Workspace // IC</span>
                  </div>
                  <h2 className="text-[32px] font-black text-gray-900 tracking-tight">结构化研究 Canvas</h2>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => { setCanvasData(null); setInput(''); }} className="px-6 py-2.5 text-xs font-bold text-gray-500 bg-white border border-gray-100 rounded-lg hover:bg-gray-50 transition-colors">重置</button>
                  <button className="flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-gray-900 rounded-lg hover:bg-black shadow-md transition-all"><Download size={14} /> 导出 PDF</button>
                </div>
              </div>

              {/* Three Column Layout - Ensuring overflow-visible for shadows */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start overflow-visible pb-12">
                
                {/* Column 1: Evidence */}
                <div className="space-y-4 overflow-visible px-1">
                  <div className="flex items-center gap-2 px-1">
                    <div className="w-1 h-4 bg-blue-500 rounded-full" />
                    <h3 className="font-bold text-gray-400 uppercase tracking-widest text-[11px]">证据 Evidence</h3>
                  </div>
                  <div className="space-y-4 max-h-[1200px] overflow-y-auto pr-2 [&::-webkit-scrollbar]:hidden scrollbar-none pb-4">
                    {canvasData.evidence.map((item) => {
                      const isRelated = activeInsight?.evidenceIds.includes(item.id);
                      return (
                        <div key={item.id} ref={el => { evidenceRefs.current[item.id] = el; }}
                          className={`bg-white p-5 rounded-[16px] border border-[rgba(0,0,0,0.06)] transition-all duration-500 ${
                            activeInsightId 
                              ? (isRelated ? 'border-indigo-400 shadow-xl opacity-100 scale-[1.02] z-10' : 'opacity-20 grayscale scale-[0.98]')
                              : 'shadow-[0_2px_8px_rgba(0,0,0,0.02)]'
                          }`}
                        >
                          <p className="text-[15px] text-gray-800 leading-relaxed font-medium italic line-clamp-4">“{item.text}”</p>
                          <div className="mt-4">
                            <span className="text-[9px] font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100">{item.source}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Column 2: Insights */}
                <div className="space-y-4 overflow-visible px-1">
                  <div className="flex items-center gap-2 px-1">
                    <div className="w-1 h-4 bg-amber-500 rounded-full" />
                    <h3 className="font-bold text-gray-400 uppercase tracking-widest text-[11px]">洞察 Insights</h3>
                  </div>
                  <div className="space-y-6 pb-4">
                    {canvasData.insights.map((insight) => {
                      const isExpanded = selectedInsightId === insight.id;
                      const isActive = insight.id === activeInsightId;
                      
                      return (
                        <motion.div key={insight.id} ref={el => { insightRefs.current[insight.id] = el; }} layout
                          onClick={() => setSelectedInsightId(isExpanded ? null : insight.id)}
                          onMouseEnter={() => setHoveredInsightId(insight.id)}
                          onMouseLeave={() => setHoveredInsightId(null)}
                          className={`cursor-pointer bg-white rounded-[20px] border border-[rgba(0,0,0,0.06)] transition-all duration-500 overflow-hidden relative ${
                            isActive 
                              ? 'border-indigo-300 shadow-[0_12px_40px_rgba(99,102,241,0.12)] z-20' 
                              : 'shadow-[0_4px_16px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)]'
                          }`}
                        >
                          <div className="p-6 pb-4">
                            <div className="flex justify-between items-start mb-6 gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="bg-[#FFFBEB] text-[#D97706] px-3 py-1.5 rounded-lg border border-[#FDE68A] shadow-sm inline-flex items-center max-w-full min-w-0">
                                  <span className="text-[11px] font-bold uppercase tracking-widest whitespace-nowrap overflow-hidden text-ellipsis block w-full">
                                    {insight.theoryName || "核心命题"}
                                  </span>
                                </div>
                              </div>
                              <div className="flex-shrink-0 flex flex-col items-center bg-gray-50 px-2 py-1.5 rounded-lg border border-gray-100 min-w-[50px]">
                                <span className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter mb-0.5 leading-none">置信度</span>
                                <span className="text-[10px] font-bold text-gray-700 leading-none">{insight.confidence}</span>
                              </div>
                            </div>

                            <h4 className={`text-[24px] font-bold leading-[1.3] mb-4 transition-colors tracking-tight ${isActive ? 'text-indigo-600' : 'text-gray-900'}`}>
                              {insight.title}
                            </h4>

                            <p className="text-[15px] text-gray-500 leading-relaxed font-medium mb-4">
                              {insight.description}
                            </p>

                            {!isExpanded && (
                              <div className="flex justify-center pt-2 opacity-10">
                                <motion.div animate={{ y: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
                                  <ChevronDown size={24} />
                                </motion.div>
                              </div>
                            )}
                          </div>

                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                                <div className="px-6 pb-8 space-y-6">
                                  <div className="bg-[#F9FAFB] rounded-[16px] p-5 border border-gray-100 shadow-inner">
                                    <div className="flex items-center gap-2 mb-3 text-indigo-700">
                                      <Brain size={18} />
                                      <span className="text-[11px] font-bold uppercase tracking-[0.15em]">认知逻辑链</span>
                                    </div>
                                    <p className="text-[14px] text-gray-700 leading-relaxed italic font-medium">“{insight.logicChain}”</p>
                                  </div>
                                  <div className="bg-[#F9FAFB] rounded-[16px] p-5 border border-gray-100">
                                    <div className="flex items-center gap-2 mb-3 text-emerald-700">
                                      <BarChart3 size={18} />
                                      <span className="text-[11px] font-bold uppercase tracking-[0.15em]">验证指标</span>
                                    </div>
                                    <p className="text-[14px] text-gray-700 leading-relaxed font-bold">{insight.validationMetrics}</p>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                {/* Column 3: Opportunities */}
                <div className="space-y-4 overflow-visible px-1">
                  <div className="flex items-center gap-2 px-1">
                    <div className="w-1 h-4 bg-emerald-500 rounded-full" />
                    <h3 className="font-bold text-gray-400 uppercase tracking-widest text-[11px]">战略机会 Opportunities</h3>
                  </div>
                  <div className="space-y-6 pb-4">
                    {canvasData.opportunities.map((opp, idx) => (
                      <OpportunityItem key={idx} opp={opp} />
                    ))}

                    <div className="bg-indigo-600 p-8 rounded-[20px] shadow-lg text-white relative overflow-hidden group">
                      <div className="absolute -top-10 -right-10 opacity-10 group-hover:scale-110 transition-transform duration-700"><Sparkles size={160} /></div>
                      <h4 className="text-[10px] font-bold mb-4 flex items-center gap-2 uppercase tracking-[0.2em] opacity-80">研究综述结论</h4>
                      <p className="text-[18px] text-white leading-[1.5] font-bold italic">“{canvasData.summary}”</p>
                    </div>
                  </div>
                </div>

              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="py-16 text-center">
        <p className="text-gray-300 text-[9px] font-bold uppercase tracking-[0.4em]">Insight Canvas // Build 2025.03.R1</p>
      </footer>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<App />);
}
