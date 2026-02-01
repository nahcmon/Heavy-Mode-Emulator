import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  Settings, 
  Play, 
  RefreshCw, 
  Cpu, 
  Users, 
  CheckCircle2, 
  Terminal, 
  Activity, 
  BrainCircuit,
  LayoutDashboard,
  FileText,
  AlertCircle,
  Clock,
  Trash2,
  Share2,
  Layers,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Brain,
  Zap,
  Check
} from 'lucide-react';

// --- Types & Interfaces ---

type AppStatus = 'idle' | 'orchestrating' | 'agents_running' | 'synthesizing' | 'complete' | 'error';
type StrategyMode = 'distributed' | 'ensemble';

interface Config {
  baseUrl: string;
  apiKey: string;
  model: string;
  numAgents: number;
  autoAgents: boolean;
  mode: StrategyMode;
}

interface AgentState {
  id: number;
  question: string;
  content: string;
  status: 'pending' | 'running' | 'complete' | 'error';
  tokenCount: number;
  speed: number; // tokens per second (Rolling during run, Average upon completion)
  startTime: number;
}

// --- Helper Functions ---

const countTokens = (text: string): number => {
  // Rough estimation: ~4 chars per token is a common rule of thumb for English text
  return Math.ceil(text.length / 4);
};

// Helper class for rolling window speed calculation
class SpeedTracker {
  private history: { time: number; count: number }[] = [];
  
  update(totalTokens: number): number {
    const now = Date.now();
    this.history.push({ time: now, count: totalTokens });
    
    // Prune history to keep relevant window (approx last 10 tokens)
    while (this.history.length > 1 && this.history[this.history.length - 1].count - this.history[0].count > 10) {
      this.history.shift();
    }
    
    if (this.history.length < 2) return 0;
    
    const start = this.history[0];
    const end = this.history[this.history.length - 1];
    const deltaTokens = end.count - start.count;
    const deltaTime = (end.time - start.time) / 1000;
    
    return deltaTime > 0 ? deltaTokens / deltaTime : 0;
  }
  
  reset() {
    this.history = [];
  }
}

// --- Helper Components ---

// Renders Markdown/LaTeX content
const MarkdownRenderer = React.memo(({ content, className = '' }: { content: string; className?: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    
    const marked = (window as any).marked;
    const renderMathInElement = (window as any).renderMathInElement;

    if (marked) {
      marked.setOptions({ gfm: true, breaks: true });
      // Render Markdown
      try {
        containerRef.current.innerHTML = marked.parse(content || '');
      } catch (e) {
        containerRef.current.innerText = content; // Fallback
      }

      // Render Math (KaTeX)
      if (renderMathInElement) {
        renderMathInElement(containerRef.current, {
          delimiters: [
            {left: '$$', right: '$$', display: true},
            {left: '$', right: '$', display: false},
            {left: '\\(', right: '\\)', display: false},
            {left: '\\[', right: '\\]', display: true}
          ],
          throwOnError: false,
          errorColor: '#cc0000',
        });
      }
    }
  }, [content]);

  return <div ref={containerRef} className={`prose ${className}`} />;
});

// Component to handle <think> tags with collapsible UI
const ContentWithReasoning = ({ content }: { content: string }) => {
  const [isOpen, setIsOpen] = useState(true);
  const hasCollapsedRef = useRef(false);

  // Parsing Logic for <think>...</think>
  const thinkStart = content.indexOf('<think>');
  const thinkEnd = content.indexOf('</think>');
  
  let reasoning = '';
  let answer = content;
  let hasReasoning = false;
  let isReasoningDone = false;

  if (thinkStart !== -1) {
    hasReasoning = true;
    if (thinkEnd !== -1) {
      reasoning = content.substring(thinkStart + 7, thinkEnd);
      answer = content.substring(thinkEnd + 8);
      isReasoningDone = true;
    } else {
      reasoning = content.substring(thinkStart + 7);
      answer = ''; 
      isReasoningDone = false;
    }
  }

  // Auto-collapse when reasoning finishes
  useEffect(() => {
    if (isReasoningDone && !hasCollapsedRef.current) {
      setIsOpen(false);
      hasCollapsedRef.current = true;
    }
  }, [isReasoningDone]);

  if (!hasReasoning) {
    return <MarkdownRenderer content={content} />;
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-blue-900/40 bg-blue-950/20 overflow-hidden">
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-blue-300/80 hover:text-blue-200 hover:bg-blue-900/30 transition-colors select-none"
        >
          <div className="flex items-center gap-2">
            <Brain className="w-3.5 h-3.5" />
            <span>Reasoning Chain</span>
          </div>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        
        {isOpen && (
           <div className="px-3 py-3 border-t border-blue-900/30 text-xs text-blue-100/70 font-mono bg-black/20 max-h-[300px] overflow-y-auto">
              <MarkdownRenderer content={reasoning} />
              {!isReasoningDone && <span className="animate-pulse inline-block ml-1 text-blue-400">▍</span>}
           </div>
        )}
      </div>
      
      {/* Answer Area */}
      {(answer || isReasoningDone) && (
         <div className="animate-[fadeIn_0.5s_ease-out]">
            <MarkdownRenderer content={answer} />
         </div>
      )}
    </div>
  );
};

// Auto-scrolling logs component
const AutoScrollLogs = ({ logs }: { logs: string[] }) => {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="font-mono text-xs h-full overflow-y-auto text-green-400 p-4 bg-black rounded-lg border border-slate-800">
      {logs.length === 0 && <span className="text-slate-600 italic">System ready. Waiting for input...</span>}
      {logs.map((log, i) => (
        <div key={i} className="mb-1 border-b border-slate-900/50 pb-1 break-words">
          <span className="opacity-50 mr-2">{log.split(']')[0]}]</span>
          <span>{log.split(']').slice(1).join(']')}</span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
};

// Individual Agent Card with Auto-Scroll
const AgentCard = React.memo(({ agent }: { agent: AgentState }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  
  // Auto-scroll to bottom when content changes
  useEffect(() => {
    if (scrollRef.current && agent.status === 'running') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [agent.content, agent.status]);

  return (
    <div className={`flex flex-col h-80 rounded-xl border overflow-hidden transition-all duration-300 ${
       agent.status === 'running' 
         ? 'bg-slate-900 border-blue-500/30 shadow-[0_0_20px_rgba(59,130,246,0.1)]' 
         : 'bg-slate-900 border-slate-800'
    }`}>
       {/* Agent Header */}
       <div className="px-4 py-3 bg-slate-800/40 border-b border-slate-800 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2.5">
             <div className={`w-2.5 h-2.5 rounded-full ${
                agent.status === 'running' ? 'bg-blue-500 animate-pulse' : 
                agent.status === 'complete' ? 'bg-green-500' : 'bg-red-500'
             }`} />
             <span className="font-bold text-sm text-slate-200">Agent {agent.id}</span>
          </div>
          <div className="text-[10px] font-mono text-slate-500 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
             {agent.speed.toFixed(2)} tok/s
          </div>
       </div>
       
       {/* Task Description */}
       <div className="px-4 py-2 bg-slate-950/30 border-b border-slate-800 shrink-0">
          <p className="text-xs text-slate-400 line-clamp-1 italic" title={agent.question}>
             Task: {agent.question}
          </p>
       </div>

       {/* Streaming Content */}
       <div ref={scrollRef} className="flex-1 p-4 overflow-y-auto text-xs font-mono text-slate-300 leading-relaxed bg-slate-950/20 scroll-smooth">
          {agent.content 
            ? <ContentWithReasoning key={agent.startTime} content={agent.content} />
            : <span className="opacity-30">Initializing...</span>
          }
          {agent.status === 'running' && !agent.content && <span className="inline-block w-2 h-4 bg-blue-500 ml-1 animate-pulse align-middle" />}
       </div>
    </div>
  );
});

// --- Logic Helpers ---

// Generator to stream tokens from OpenAI-compatible API
// Optimized for low-latency chunks
async function* streamCompletion(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: any[],
  temperature: number = 0.7,
  systemInstruction?: string
) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`
  };

  const payload = {
    model,
    messages: systemInstruction 
      ? [{ role: 'system', content: systemInstruction }, ...messages] 
      : messages,
    temperature,
    stream: true,
  };

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`API Error ${response.status}: ${errText}`);
  }

  if (!response.body) throw new Error("No response body received.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    
    // Process buffer line by line
    let newlineIndex;
    while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      
      if (!line.startsWith('data:')) continue;
      
      const dataStr = line.slice(5).trim(); // Remove 'data:' prefix
      if (!dataStr || dataStr === '[DONE]') continue;

      try {
        const json = JSON.parse(dataStr);
        const content = json.choices?.[0]?.delta?.content;
        if (content) yield content;
      } catch (e) {
        // Ignore parse errors for partial/malformed chunks
      }
    }
  }
}

// --- Main Application ---

const App = () => {
  // Config & State
  const [config, setConfig] = useState<Config>({
    baseUrl: 'http://localhost:1234/v1',
    apiKey: 'lm-studio',
    model: '',
    numAgents: 4,
    autoAgents: false,
    mode: 'distributed'
  });
  
  const [query, setQuery] = useState('');
  const [isQueryExpanded, setIsQueryExpanded] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [status, setStatus] = useState<AppStatus>('idle');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'final' | 'logs'>('dashboard');
  
  // Execution Data
  const [orchestratorOutput, setOrchestratorOutput] = useState('');
  const [agents, setAgents] = useState<AgentState[]>([]);
  const [synthesis, setSynthesis] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  
  // Metrics
  const [metrics, setMetrics] = useState({ 
    duration: 0, 
    totalTokens: 0,
    currentSpeed: 0 // Global tokens/sec (Rolling while running, Average when complete)
  });

  // Refs for logic persistence (avoids closure staleness in loops)
  const agentsRef = useRef<AgentState[]>([]);
  const startTimeRef = useRef<number>(0);

  // --- Actions ---

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    setLogs(prev => [...prev, `[${time}] ${msg}`]);
  };

  const fetchModels = async () => {
    try {
      addLog(`Fetching models from ${config.baseUrl}...`);
      const res = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/models`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      
      const data = await res.json();
      let models: string[] = [];
      
      if (data.data && Array.isArray(data.data)) {
        models = data.data.map((m: any) => m.id);
      } else if (Array.isArray(data)) {
        models = data.map((m: any) => m.id);
      }

      setAvailableModels(models);
      if (models.length > 0 && !config.model) {
        setConfig(prev => ({ ...prev, model: models[0] }));
      }
      addLog(`Success: Found ${models.length} models.`);
    } catch (e: any) {
      addLog(`Error fetching models: ${e.message}`);
      alert(`Connection failed to ${config.baseUrl}.\n\nEnsure your local LLM server (e.g., LM Studio) is running and CORS is enabled.`);
    }
  };

  const resetState = () => {
    setStatus('idle');
    setOrchestratorOutput('');
    setAgents([]);
    agentsRef.current = [];
    setSynthesis('');
    setLogs([]);
    setMetrics({ duration: 0, totalTokens: 0, currentSpeed: 0 });
    addLog("System reset.");
  };

  const runHeavyMode = async () => {
    if (!query.trim()) return alert("Please enter a query.");
    if (!config.model) return alert("Please select a model first.");

    resetState();
    setStatus('orchestrating');
    setActiveTab('dashboard');
    startTimeRef.current = Date.now();
    addLog(`Starting ${config.mode === 'ensemble' ? 'Ensemble' : 'Heavy'} Mode with ${config.model}...`);

    try {
      let parsedQuestions: string[] = [];
      let orchText = '';
      
      const orchSpeedTracker = new SpeedTracker();

      // --- Step 1: Orchestration / Setup ---
      if (config.mode === 'distributed') {
        addLog("Step 1: Orchestrator initializing (Distributed Mode)...");
        
        let orchPrompt = '';
        if (config.autoAgents) {
            orchPrompt = `You are a precise task delegator. Break the following query into a comprehensive set of distinct, numbered sub-questions or tasks that can be solved in parallel to answer the main query. The number of tasks should be optimized for the complexity of the query (typically between 3 to 10). Output ONLY the numbered list (1., 2., etc). Do not add introduction or conclusion.\n\nQuery: ${query}`;
        } else {
            orchPrompt = `You are a precise task delegator. Break the following query into exactly ${config.numAgents} distinct, numbered sub-questions or tasks that can be solved in parallel to answer the main query comprehensively. Output ONLY the numbered list (1., 2., etc). Do not add introduction or conclusion.\n\nQuery: ${query}`;
        }
        
        // Throttled UI Updates
        let lastUiUpdate = 0;
        for await (const chunk of streamCompletion(config.baseUrl, config.apiKey, config.model, [{ role: 'user', content: orchPrompt }], 0.6, "You are a precise question generator.")) {
          orchText += chunk;
          const currentTokens = countTokens(orchText);
          const currentSpeed = orchSpeedTracker.update(currentTokens);

          const now = Date.now();
          if (now - lastUiUpdate > 50) { // Limit to ~20fps
            setOrchestratorOutput(orchText);
            setMetrics(prev => ({ 
              ...prev, 
              duration: (now - startTimeRef.current) / 1000, 
              totalTokens: currentTokens,
              currentSpeed: currentSpeed
            }));
            lastUiUpdate = now;
          }
        }
        setOrchestratorOutput(orchText); // Final sync

        // Parse questions
        const lines = orchText.split('\n');
        parsedQuestions = lines
          .filter(l => l.match(/^\s*\d+[\.\)]/)) // Match "1." or "1)"
          .map(l => l.replace(/^\s*\d+[\.\)]\s*/, '').trim())
          .filter(l => l.length > 0);
          
        if (!config.autoAgents) {
            parsedQuestions = parsedQuestions.slice(0, config.numAgents);
            while (parsedQuestions.length < config.numAgents) {
              parsedQuestions.push(`Analyze aspect ${parsedQuestions.length + 1} of the query: "${query}"`);
            }
        } else {
            // Auto mode parsing safety
            if (parsedQuestions.length > 20) parsedQuestions = parsedQuestions.slice(0, 20);
            if (parsedQuestions.length === 0) parsedQuestions = [query];
            
            // Update UI input to show the decided number (visual feedback)
            setConfig(prev => ({ ...prev, numAgents: parsedQuestions.length }));
            addLog(`Orchestrator auto-generated ${parsedQuestions.length} tasks.`);
        }
        
        if (!config.autoAgents) addLog(`Orchestrator generated ${parsedQuestions.length} tasks.`);

      } else {
        // Ensemble Mode
        addLog("Step 1: Ensemble Mode - Broadcasting prompt...");
        orchText = "Ensemble Mode Active.\n\nRunning multiple identical agents to maximize diversity and reduce hallucination risk via consensus voting.";
        setOrchestratorOutput(orchText);
        parsedQuestions = Array(config.numAgents).fill(query);
        addLog(`Broadcasting identical prompt to ${config.numAgents} agents.`);
      }

      // --- Step 2: Parallel Agents ---
      setStatus('agents_running');
      addLog(`Step 2: Spawning ${parsedQuestions.length} parallel agents...`);

      const initialAgents: AgentState[] = parsedQuestions.map((q, idx) => ({
        id: idx + 1,
        question: config.mode === 'ensemble' ? `Ensemble Worker #${idx + 1} (Full Query Analysis)` : q,
        content: '',
        status: 'running',
        tokenCount: 0,
        speed: 0,
        startTime: Date.now()
      }));
      
      setAgents(initialAgents);
      agentsRef.current = initialAgents;

      // Start a separate UI Refresh Loop to decouple rendering from high-frequency stream events
      const uiInterval = setInterval(() => {
        // Calculate aggregate metrics
        const now = Date.now();
        const duration = (now - startTimeRef.current) / 1000;
        
        const agentsTotalTokens = agentsRef.current.reduce((acc, a) => acc + a.tokenCount, 0);
        
        // Count instantaneous speed for running agents only for the "Current Speed" global metric
        // We do NOT want to sum up average speeds of finished agents into the *live* counter.
        const agentsActiveSpeed = agentsRef.current.reduce((acc, a) => {
           return acc + (a.status === 'running' ? a.speed : 0);
        }, 0);

        const totalGenerated = countTokens(orchText) + agentsTotalTokens;

        setAgents([...agentsRef.current]);
        setMetrics({
          duration,
          totalTokens: totalGenerated,
          currentSpeed: agentsActiveSpeed
        });

      }, 100); // 10 FPS refresh rate

      // Define worker for single agent
      const runAgent = async (index: number) => {
        const agentQ = config.mode === 'ensemble' ? query : parsedQuestions[index];
        const agentPrompt = config.mode === 'ensemble'
           ? `Query: ${agentQ}\n\nProvide a detailed, expert-level analysis and answer. Focus on accuracy and depth.`
           : `Question: ${agentQ}\n\nProvide a detailed, step-by-step reasoning answer.`;
        
        const systemPrompt = config.mode === 'ensemble'
           ? "You are an expert analyst. Provide a comprehensive, independent answer."
           : "You are an expert analyst. Provide detailed step-by-step reasoning.";
        
        const speedTracker = new SpeedTracker();

        try {
          let agentContent = '';
          const stream = streamCompletion(
            config.baseUrl, 
            config.apiKey, 
            config.model, 
            [{ role: 'user', content: agentPrompt }], 
            0.8, 
            systemPrompt
          );

          for await (const chunk of stream) {
            agentContent += chunk;
            
            const current = agentsRef.current[index];
            const tc = countTokens(agentContent);
            const speed = speedTracker.update(tc); // Rolling window speed
            
            // Only update the Ref, do NOT trigger setState here
            agentsRef.current[index] = {
              ...current,
              content: agentContent,
              tokenCount: tc,
              speed: speed
            };
          }
          
          // Agent Finished: Calculate Average Speed over full duration
          const endTime = Date.now();
          const agentDuration = (endTime - agentsRef.current[index].startTime) / 1000;
          
          agentsRef.current[index].status = 'complete';
          agentsRef.current[index].speed = agentDuration > 0 
            ? agentsRef.current[index].tokenCount / agentDuration 
            : 0;

        } catch (e: any) {
          console.error(`Agent ${index + 1} failed`, e);
          agentsRef.current[index].content += `\n\n[FATAL ERROR: ${e.message}]`;
          agentsRef.current[index].status = 'error';
          agentsRef.current[index].speed = 0;
        }
      };

      // Run all agents in parallel
      await Promise.all(parsedQuestions.map((_, i) => runAgent(i)));
      
      // Stop UI Loop and do final sync
      clearInterval(uiInterval);
      setAgents([...agentsRef.current]); 
      addLog("All agents completed tasks.");

      // --- Step 3: Synthesis ---
      setStatus('synthesizing');
      addLog("Step 3: Synthesizing final response...");
      
      const combined = agentsRef.current
        .map(a => `[[Agent ${a.id} Output]]: ${a.content}`)
        .join('\n\n');
        
      let synthPrompt = '';
      if (config.mode === 'distributed') {
         synthPrompt = `The user asked: "${query}"\n\nI have run ${config.numAgents} parallel agents to analyze this. Here are their detailed reports:\n\n${combined}\n\nBased on these outputs, provide a comprehensive, coherent, and final answer to the user's original query. Cite specific agents if necessary.`;
      } else {
         synthPrompt = `The user asked: "${query}"\n\nI executed this prompt ${config.numAgents} times in parallel to get diverse reasoning. Here are the ${config.numAgents} independent responses:\n\n${combined}\n\nTask: Critically evaluate these responses. Identify the most accurate and insightful parts from each. Synthesize a "Best Of" final answer that combines the strongest points while filtering out hallucinations or weak reasoning.`;
      }

      let synthText = '';
      const synthSpeedTracker = new SpeedTracker();
      let lastSynthUpdate = 0;
      
      const synthStream = streamCompletion(
        config.baseUrl,
        config.apiKey,
        config.model,
        [{ role: 'user', content: synthPrompt }],
        0.5,
        "You are a master synthesizer. Combine multiple reports into one perfect answer."
      );

      for await (const chunk of synthStream) {
        synthText += chunk;
        const now = Date.now();
        
        const currentTokens = countTokens(synthText);
        const currentSpeed = synthSpeedTracker.update(currentTokens);

        if (now - lastSynthUpdate > 50) { // Throttled updates
           setSynthesis(synthText);
           setMetrics(prev => ({
              ...prev,
              duration: (now - startTimeRef.current) / 1000,
              totalTokens: countTokens(orchText) + agentsRef.current.reduce((acc, a) => acc + a.tokenCount, 0) + currentTokens,
              currentSpeed: currentSpeed
           }));
           lastSynthUpdate = now;
        }
      }
      setSynthesis(synthText); // Final sync

      // Finalize
      const endTime = Date.now();
      const totalTime = (endTime - startTimeRef.current) / 1000;
      const totalTokens = 
        countTokens(orchText) + 
        agentsRef.current.reduce((acc, a) => acc + a.tokenCount, 0) + 
        countTokens(synthText);

      // Final metrics update: Set global speed to Overall Average
      setMetrics({ 
         duration: totalTime, 
         totalTokens, 
         currentSpeed: totalTime > 0 ? totalTokens / totalTime : 0 
      });
      setStatus('complete');
      addLog(`Heavy Mode completed in ${totalTime.toFixed(1)}s.`);
      setActiveTab('final'); 

    } catch (e: any) {
      console.error(e);
      addLog(`Workflow failed: ${e.message}`);
      setStatus('error');
    }
  };

  // --- Render ---

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-sans selection:bg-blue-500/30">
      
      {/* Top Navigation / Config */}
      <header className="bg-slate-900 border-b border-slate-800 p-4 sticky top-0 z-50 shadow-2xl">
        <div className="max-w-7xl mx-auto flex flex-col gap-4">
          
          {/* Title Row */}
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg shadow-lg shadow-blue-500/20 transition-colors ${config.mode === 'distributed' ? 'bg-blue-600' : 'bg-purple-600'}`}>
                <BrainCircuit className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">Heavy Mode Emulator</h1>
                <p className="text-xs text-slate-400 font-medium">Parallel Inference Engine • Client-Side</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
               {metrics.duration > 0 && (
                 <div className="hidden md:flex items-center gap-4 text-xs font-mono bg-slate-800 px-3 py-1.5 rounded border border-slate-700">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Clock className="w-3 h-3" /> {metrics.duration.toFixed(1)}s
                    </span>
                    <span className="w-px h-3 bg-slate-700"></span>
                    <span className="flex items-center gap-1.5 text-blue-400">
                      <FileText className="w-3 h-3" /> {metrics.totalTokens} total tokens
                    </span>
                    <span className="w-px h-3 bg-slate-700"></span>
                    <span className="flex items-center gap-1.5 text-amber-400">
                      <Zap className="w-3 h-3" /> {metrics.currentSpeed.toFixed(1)} tok/s
                    </span>
                 </div>
               )}
               <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-2 border ${
                  status === 'idle' ? 'border-slate-700 bg-slate-800 text-slate-400' :
                  status === 'complete' ? 'border-green-800 bg-green-900/30 text-green-400' :
                  status === 'error' ? 'border-red-800 bg-red-900/30 text-red-400' :
                  'border-blue-800 bg-blue-900/30 text-blue-400 animate-pulse'
               }`}>
                  <Activity className="w-3 h-3" />
                  {status.replace('_', ' ')}
               </div>
            </div>
          </div>

          {/* Controls Config */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            
            {/* Strategy Selector */}
            <div className="lg:col-span-3">
               <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block tracking-wider">Strategy Mode</label>
               <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-700">
                  <button 
                     onClick={() => setConfig({...config, mode: 'distributed'})}
                     className={`flex-1 flex items-center justify-center gap-2 px-3 py-1.5 rounded text-xs font-bold transition-all ${config.mode === 'distributed' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                     title="Break query into sub-tasks"
                  >
                     <Share2 className="w-3 h-3" /> Divide & Conquer
                  </button>
                  <button 
                     onClick={() => setConfig({...config, mode: 'ensemble'})}
                     className={`flex-1 flex items-center justify-center gap-2 px-3 py-1.5 rounded text-xs font-bold transition-all ${config.mode === 'ensemble' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                     title="Run same query multiple times"
                  >
                     <Layers className="w-3 h-3" /> Ensemble
                  </button>
               </div>
            </div>

            <div className="lg:col-span-3">
               <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block tracking-wider">API Base URL</label>
               <div className="relative group">
                 <Settings className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 group-focus-within:text-blue-400 transition-colors" />
                 <input 
                   type="text" 
                   value={config.baseUrl}
                   onChange={e => setConfig({...config, baseUrl: e.target.value})}
                   className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                   placeholder="http://localhost:1234/v1"
                 />
               </div>
            </div>
            
            <div className="lg:col-span-2">
               <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block tracking-wider">Target Model</label>
               <div className="flex gap-2">
                  <select 
                    value={config.model}
                    onChange={e => setConfig({...config, model: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-2 text-sm text-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all appearance-none"
                  >
                    <option value="" disabled>Select Model...</option>
                    {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <button 
                    onClick={fetchModels}
                    className="p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-400 hover:text-white transition-all"
                    title="Refresh Models"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
               </div>
            </div>

            <div className="lg:col-span-2">
              <div className="flex justify-between mb-1 items-center">
                <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Parallel Agents</label>
                {config.mode === 'distributed' && (
                  <div className="flex items-center gap-1.5 cursor-pointer" onClick={() => setConfig(c => ({...c, autoAgents: !c.autoAgents}))}>
                    <div className={`w-3 h-3 rounded border flex items-center justify-center transition-colors ${config.autoAgents ? 'bg-blue-500 border-blue-500' : 'border-slate-600'}`}>
                      {config.autoAgents && <Check className="w-2 h-2 text-white" />} 
                    </div>
                    <span className={`text-[10px] font-bold ${config.autoAgents ? 'text-blue-400' : 'text-slate-500'}`}>AUTO</span>
                  </div>
                )}
              </div>
              <input 
                type="number" min="1" step="1"
                disabled={config.mode === 'distributed' && config.autoAgents}
                value={config.numAgents}
                onChange={e => setConfig({...config, numAgents: Math.max(1, parseInt(e.target.value) || 1)})}
                className={`w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all ${config.mode === 'distributed' && config.autoAgents ? 'opacity-50 cursor-not-allowed text-slate-500' : ''}`}
              />
            </div>

            <div className="lg:col-span-2 flex gap-2">
               <button 
                 onClick={runHeavyMode}
                 disabled={status !== 'idle' && status !== 'complete' && status !== 'error'}
                 className={`flex-1 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-900/20 active:scale-95 ${config.mode === 'distributed' ? 'bg-gradient-to-r from-blue-600 to-indigo-600' : 'bg-gradient-to-r from-purple-600 to-pink-600'}`}
               >
                 {status === 'idle' || status === 'complete' || status === 'error' ? <Play className="w-4 h-4 fill-current" /> : <Activity className="w-4 h-4 animate-spin" />}
                 RUN
               </button>
               {(status !== 'idle') && (
                 <button onClick={resetState} className="p-2 bg-slate-800 hover:bg-red-900/30 border border-slate-700 hover:border-red-900/50 rounded-lg text-slate-400 hover:text-red-400 transition-colors" title="Reset">
                   <Trash2 className="w-4 h-4" />
                 </button>
               )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col max-w-7xl mx-auto w-full p-4 lg:p-6 gap-6">
        
        {/* IDLE STATE: Query Input */}
        {status === 'idle' && !synthesis && (
          <div className="flex-1 flex flex-col justify-center max-w-3xl mx-auto w-full animate-[fadeIn_0.5s_ease-out]">
             <div className="text-center mb-10 space-y-4">
                <h2 className="text-4xl font-bold text-white tracking-tight">What shall we solve today?</h2>
                <p className="text-slate-400 text-lg">Enter a complex prompt. The system will spawn {config.numAgents} autonomous agents to analyze it in parallel.</p>
             </div>
             
             <div className="relative group">
               <div className={`absolute -inset-0.5 bg-gradient-to-r rounded-2xl opacity-20 group-hover:opacity-40 transition duration-500 blur ${config.mode === 'distributed' ? 'from-blue-500 to-purple-600' : 'from-purple-500 to-pink-600'}`}></div>
               <div className="relative">
                 <textarea 
                   value={query}
                   onChange={e => setQuery(e.target.value)}
                   placeholder="e.g. Compare the architectural philosophies of Rust vs. Go for microservices, focusing on concurrency patterns..."
                   className="w-full bg-slate-900 border border-slate-700 rounded-xl p-6 text-lg text-white placeholder-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none resize-none shadow-2xl h-56 transition-all"
                 />
                 <div className="absolute bottom-4 right-4 text-xs text-slate-500 font-mono">
                   {countTokens(query)} tokens
                 </div>
               </div>
             </div>
             
             {!config.model && (
               <div className="mt-6 flex items-center gap-2 text-amber-400 bg-amber-900/20 p-3 rounded-lg border border-amber-900/50 justify-center">
                 <AlertCircle className="w-5 h-5" />
                 <span className="text-sm font-medium">Please select a model from the header to begin.</span>
               </div>
             )}
          </div>
        )}

        {/* RUNNING STATE: Dashboard */}
        {(status !== 'idle' || synthesis) && (
          <>
            {/* Persistent Query View */}
            <div className="bg-slate-900/80 rounded-xl border border-slate-800 shadow-md backdrop-blur-sm overflow-hidden transition-all duration-300">
               <div 
                 onClick={() => setIsQueryExpanded(!isQueryExpanded)}
                 className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-slate-800/50"
               >
                  <div className="flex items-center gap-2 text-slate-300">
                     <MessageSquare className="w-4 h-4 text-blue-400" />
                     <span className="text-xs font-bold uppercase tracking-wider">Mission Directive</span>
                  </div>
                  {isQueryExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
               </div>
               <div className={`px-4 text-sm text-slate-300 font-mono transition-all duration-300 ${isQueryExpanded ? 'pb-4 max-h-96 overflow-y-auto' : 'max-h-0 overflow-hidden'}`}>
                  {query}
               </div>
               {!isQueryExpanded && (
                  <div className="px-4 pb-3 text-sm text-slate-400 line-clamp-1 font-mono opacity-80">
                     {query}
                  </div>
               )}
            </div>

            {/* View Tabs */}
            <nav className="flex space-x-1 bg-slate-900/50 p-1 rounded-xl border border-slate-800 self-center">
               {[
                 { id: 'dashboard', label: 'Live Dashboard', icon: LayoutDashboard },
                 { id: 'final', label: 'Final Report', icon: FileText },
                 { id: 'logs', label: 'System Logs', icon: Terminal }
               ].map(tab => (
                 <button
                   key={tab.id}
                   onClick={() => setActiveTab(tab.id as any)}
                   className={`px-4 py-2 text-sm font-medium rounded-lg flex items-center gap-2 transition-all ${
                     activeTab === tab.id 
                       ? 'bg-slate-700 text-white shadow-md' 
                       : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                   }`}
                 >
                   <tab.icon className="w-4 h-4" /> {tab.label}
                 </button>
               ))}
            </nav>

            <div className="flex-1 overflow-hidden flex flex-col">
               
               {/* --- DASHBOARD VIEW --- */}
               {activeTab === 'dashboard' && (
                 <div className="space-y-6 h-full overflow-y-auto pb-20 pr-2">
                    
                    {/* 1. Orchestrator Card */}
                    <section className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-lg">
                       <div className="bg-slate-800/50 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                          <div className={`flex items-center gap-2 ${config.mode === 'distributed' ? 'text-purple-400' : 'text-pink-400'}`}>
                             <Cpu className="w-5 h-5" />
                             <h3 className="font-bold text-sm uppercase tracking-wider">Step 1: {config.mode === 'distributed' ? 'Orchestration' : 'Ensemble Setup'}</h3>
                          </div>
                          {orchestratorOutput && <span className="text-xs text-slate-500 font-mono">Completed</span>}
                       </div>
                       <div className="p-4 text-sm text-slate-300 font-mono bg-slate-950/50 max-h-40 overflow-y-auto leading-relaxed">
                          {orchestratorOutput 
                            ? <ContentWithReasoning key={startTimeRef.current} content={orchestratorOutput} /> 
                            : <span className="flex items-center gap-2 text-purple-400/50"><Activity className="w-4 h-4 animate-spin" /> Generating Plan...</span>
                          }
                       </div>
                    </section>

                    {/* 2. Agents Grid */}
                    <section>
                       <div className={`flex items-center gap-2 mb-4 px-1 ${config.mode === 'distributed' ? 'text-blue-400' : 'text-purple-400'}`}>
                          <Users className="w-5 h-5" />
                          <h3 className="font-bold text-sm uppercase tracking-wider">Step 2: Parallel Analysis ({agents.length})</h3>
                       </div>
                       
                       <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                          {agents.length === 0 && (
                             <div className="col-span-full h-32 flex items-center justify-center border-2 border-dashed border-slate-800 rounded-xl text-slate-600 italic">
                                Waiting for Orchestrator to assign tasks...
                             </div>
                          )}
                          
                          {agents.map(agent => (
                             <AgentCard key={agent.id} agent={agent} />
                          ))}
                       </div>
                    </section>

                    {/* 3. Synthesis Card */}
                    <section className={`rounded-xl border overflow-hidden transition-all duration-500 ${
                      status === 'synthesizing' || status === 'complete'
                        ? 'bg-slate-900 border-amber-500/30 shadow-lg'
                        : 'bg-slate-900/50 border-slate-800 opacity-70'
                    }`}>
                       <div className="bg-slate-800/50 px-4 py-3 border-b border-slate-800 flex items-center gap-2 text-amber-400">
                          <CheckCircle2 className="w-5 h-5" />
                          <h3 className="font-bold text-sm uppercase tracking-wider">Step 3: Synthesis & Consensus</h3>
                       </div>
                       <div className="p-6 min-h-[160px] text-slate-300">
                          {synthesis ? (
                             <ContentWithReasoning key={startTimeRef.current} content={synthesis} />
                          ) : (
                             <div className="h-full flex flex-col items-center justify-center text-slate-600 gap-2">
                                <BrainCircuit className={`w-8 h-8 ${status === 'synthesizing' ? 'animate-pulse text-amber-900' : 'text-slate-800'}`} />
                                <span className="text-sm italic">
                                   {status === 'synthesizing' ? 'Synthesizing insights from all agents...' : 'Waiting for parallel tasks to complete...'}
                                </span>
                             </div>
                          )}
                       </div>
                    </section>
                 </div>
               )}

               {/* --- FINAL REPORT VIEW --- */}
               {activeTab === 'final' && (
                  <div className="h-full overflow-y-auto pb-20 animate-[fadeIn_0.3s_ease-out]">
                     <div className="max-w-4xl mx-auto space-y-6">
                        {/* Stats Banner */}
                        <div className="bg-slate-900 rounded-xl p-6 border border-slate-800 flex flex-wrap gap-8 items-center justify-between shadow-lg">
                           <div>
                              <div className="text-sm text-slate-500 uppercase font-bold tracking-wider mb-1">Total Time</div>
                              <div className="text-2xl font-mono text-white">{metrics.duration.toFixed(2)}s</div>
                           </div>
                           <div>
                              <div className="text-sm text-slate-500 uppercase font-bold tracking-wider mb-1">Total Content</div>
                              <div className="text-2xl font-mono text-white">{metrics.totalTokens} <span className="text-base text-slate-500">tokens</span></div>
                           </div>
                           <div>
                              <div className="text-sm text-slate-500 uppercase font-bold tracking-wider mb-1">Throughput</div>
                              <div className="text-2xl font-mono text-blue-400">
                                {metrics.currentSpeed.toFixed(2)} <span className="text-base text-blue-900">tok/s</span>
                              </div>
                           </div>
                        </div>
                        
                        {/* Content */}
                        <div className="bg-slate-900 p-10 rounded-xl border border-slate-800 shadow-2xl">
                           {synthesis ? (
                              <ContentWithReasoning key={startTimeRef.current} content={synthesis} />
                           ) : (
                              <div className="text-center py-20 text-slate-600 italic">No final report generated yet.</div>
                           )}
                        </div>
                     </div>
                  </div>
               )}

               {/* --- LOGS VIEW --- */}
               {activeTab === 'logs' && <AutoScrollLogs logs={logs} />}

            </div>
          </>
        )}
      </main>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);