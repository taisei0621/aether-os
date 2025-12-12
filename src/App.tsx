import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, Zap, Shield, Brain, // Added Brain back
  CheckCircle2, BarChart3, 
  Target, User, Book, Plus, Trash2,
  RefreshCw, Eye, Clock, Hash, X, Play, Pause, StopCircle, Calendar
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  onSnapshot, 
  updateDoc, 
  increment,
  serverTimestamp,
  deleteField,
  Timestamp
} from 'firebase/firestore';

// --- Global Styles & Animation ---
const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@300;500;700&family=Noto+Sans+JP:wght@300;400;700&display=swap');

  :root {
    --primary: #00f0ff;
    --secondary: #7000ff;
    --bg: #050510;
    --surface: #0a0a1f;
    --text: #e0e6ed;
    --success: #00ff9d;
    --font-ui: 'Rajdhani', sans-serif;
    --font-body: 'Noto Sans JP', sans-serif;
  }

  /* Accessibility Mode Overrides */
  .access-mode {
    --primary: #ffce00; /* Yellow/Orange for high contrast */
    --secondary: #0055ff; /* Strong Blue */
    --bg: #121212;
    --surface: #202020;
    --text: #ffffff;
    --success: #ffffff;
  }

  body {
    background-color: var(--bg);
    color: var(--text);
    font-family: var(--font-body);
    overflow: hidden;
    transition: background-color 0.5s ease;
  }

  .ui-font { font-family: var(--font-ui); }

  /* Liquid Animation Background */
  .liquid-bg {
    position: absolute;
    top: 0; left: 0; width: 100%; height: 100%;
    overflow: hidden;
    z-index: -1;
    opacity: 0.2;
  }
  .orb {
    position: absolute;
    border-radius: 50%;
    filter: blur(80px);
    animation: float 20s infinite ease-in-out;
  }
  .orb-1 {
    width: 60vw; height: 60vw;
    background: var(--secondary);
    top: -20%; left: -10%;
    animation-delay: 0s;
  }
  .orb-2 {
    width: 50vw; height: 50vw;
    background: var(--primary);
    bottom: -10%; right: -10%;
    animation-delay: -5s;
  }

  @keyframes float {
    0% { transform: translate(0, 0) rotate(0deg); }
    50% { transform: translate(30px, 50px) rotate(180deg); }
    100% { transform: translate(0, 0) rotate(360deg); }
  }

  /* Glitch Effect for Headers */
  .glitch {
    position: relative;
  }
  .glitch::before, .glitch::after {
    content: attr(data-text);
    position: absolute;
    top: 0; left: 0;
    width: 100%; height: 100%;
    opacity: 0.8;
  }
  .glitch::before {
    color: var(--primary);
    z-index: -1;
    animation: glitch-anim-1 2s infinite linear alternate-reverse;
  }
  .glitch::after {
    color: var(--secondary);
    z-index: -2;
    animation: glitch-anim-2 3s infinite linear alternate-reverse;
  }
  @keyframes glitch-anim-1 {
    0% { clip-path: inset(20% 0 80% 0); transform: translate(-2px, 0); }
    20% { clip-path: inset(60% 0 10% 0); transform: translate(2px, 0); }
    100% { clip-path: inset(10% 0 50% 0); transform: translate(-1px, 0); }
  }
  @keyframes glitch-anim-2 {
    0% { clip-path: inset(10% 0 60% 0); transform: translate(2px, 0); }
    100% { clip-path: inset(80% 0 5% 0); transform: translate(-2px, 0); }
  }

  /* HUD Elements */
  .hud-panel {
    background: rgba(10, 10, 31, 0.6);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  }
  
  .neon-border {
    position: relative;
    overflow: hidden;
  }
  .neon-border::after {
    content: '';
    position: absolute;
    bottom: 0; left: 0;
    width: 100%; height: 2px;
    background: linear-gradient(90deg, transparent, var(--primary), transparent);
    transform: translateX(-100%);
    animation: shine 3s infinite;
  }
  @keyframes shine {
    100% { transform: translateX(100%); }
  }

  /* Particle Animation */
  .particle {
    position: absolute;
    pointer-events: none;
    animation: particle-fly 0.8s ease-out forwards;
  }
  @keyframes particle-fly {
    0% { transform: translate(0, 0) scale(1); opacity: 1; }
    100% { transform: translate(var(--tx), var(--ty)) scale(0); opacity: 0; }
  }

  /* Custom Scrollbar */
  ::-webkit-scrollbar {
    width: 8px;
  }
  ::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.05);
  }
  ::-webkit-scrollbar-thumb {
    background: var(--primary);
    border-radius: 4px;
  }
`;

// --- Audio Engine (Web Audio API) ---
class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.3; // Default volume
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playUI(type: 'hover' | 'click' | 'success' | 'error') {
    if (!this.ctx || !this.masterGain) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.connect(gain);
    gain.connect(this.masterGain);

    const now = this.ctx.currentTime;

    if (type === 'hover') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.05);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'click') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'success') {
      // Arpeggio
      [0, 0.1, 0.2].forEach((delay, i) => {
        const o = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        o.connect(g);
        g.connect(this.masterGain!);
        o.type = 'sine';
        o.frequency.setValueAtTime(880 * (1 + i * 0.5), now + delay); // A5, E6, A6
        g.gain.setValueAtTime(0.1, now + delay);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.3);
        o.start(now + delay);
        o.stop(now + delay + 0.3);
      });
    }
  }

  // Brown noise generator for focus
  private noiseNode: ScriptProcessorNode | null = null;
  private noiseGain: GainNode | null = null;
  
  toggleFocusNoise(active: boolean) {
    if (!this.ctx || !this.masterGain) return;

    if (active) {
      if (this.noiseNode) return; // Already playing

      const bufferSize = 4096;
      this.noiseNode = this.ctx.createScriptProcessor(bufferSize, 1, 1);
      this.noiseNode.onaudioprocess = (e) => {
        const output = e.outputBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + (0.02 * white)) / 1.02;
          lastOut = output[i];
          output[i] *= 3.5; // Compensate for gain loss
        }
      };
      let lastOut = 0;

      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0.0; // Start silent
      
      this.noiseNode.connect(this.noiseGain);
      this.noiseGain.connect(this.masterGain);
      
      this.noiseGain.gain.linearRampToValueAtTime(0.15, this.ctx.currentTime + 2); // Fade in
    } else {
      if (this.noiseGain) {
        this.noiseGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5); // Fade out
        setTimeout(() => {
          if (this.noiseNode) this.noiseNode.disconnect();
          if (this.noiseGain) this.noiseGain.disconnect();
          this.noiseNode = null;
          this.noiseGain = null;
        }, 500);
      }
    }
  }
}

const audio = new AudioEngine();

// ステップ1でコピーした自分の設定情報を貼る
const firebaseConfig = {
  apiKey: "AIzaSyBjEshssp5e6MhYe7SCTLP7ANiy2fC_JO8",
  authDomain: "aether-os-bfe4d.firebaseapp.com",
  projectId: "aether-os-bfe4d",
  storageBucket: "aether-os-bfe4d.firebasestorage.app",
  messagingSenderId: "389689432938",
  appId: "1:389689432938:web:a43b4a9e7dd9aebff8a313"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
// appId 変数は削除し、コード内の appId を使っている箇所（doc(...)の中など）を
// 直接 'my-app' などの固定文字列にするか、firebaseConfig.projectId を使うように修正します。

// --- Types ---
type Tab = 'dashboard' | 'habits' | 'profile' | 'manual'; // Removed 'focus'
type HabitType = 'time'; // Enforced to 'time' only

interface LogEntry {
  id: string;
  habitName: string;
  category: string;
  timestamp: Timestamp;
  duration: number; // minutes
}

interface UserData {
  level: number;
  xp: number;
  xpToNext: number;
  categoryXp: Record<string, number>;
  streak: number;
  totalFocusTime: number; // minutes
  accessibilityMode: boolean;
  habits: Record<string, Habit>;
  lastLogin: any; // Timestamp
  dailyScore: number;
  scoreHistory: number[];
  todayLogs: LogEntry[]; // New: For timeline
}

interface Habit {
  id: string;
  name: string;
  category: '学習' | '健康' | '創造' | string;
  type: HabitType;
  dailyValue: number;
  streak: number;
  xpValue: number;
}

// --- Components ---

export default function AetherOS() {
  const [user, setUser] = useState<any>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isBooted, setIsBooted] = useState(false);
  const [particles, setParticles] = useState<{id: number, x: number, y: number, tx: number, ty: number}[]>([]);
  
  // Auth & Data Init
  useEffect(() => {
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsubscribe();
  }, []);

  // Firestore Listener
  useEffect(() => {
    if (!user) return;
    
    // Using strict path as per Rule 1
    const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'data', 'profile');
    
    const unsub = onSnapshot(userDocRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        // Migrate data structure if needed
        const habits = data.habits || {};
        Object.keys(habits).forEach(key => {
            // Force type to 'time'
            habits[key].type = 'time';
            if (typeof habits[key].dailyValue === 'undefined') {
                habits[key].dailyValue = habits[key].dailyCount || (habits[key].completedToday ? 1 : 0);
            }
        });
        // Init categoryXp if missing
        if (!data.categoryXp) {
            data.categoryXp = { '学習': 0, '健康': 0, '創造': 0, 'その他': 0 };
        }
        // Init logs if missing
        const todayLogs = data.todayLogs || [];

        setUserData({ ...data, habits, todayLogs } as UserData);
      } else {
        // Init new user data
        const initialData: UserData = {
          level: 1,
          xp: 0,
          xpToNext: 100,
          categoryXp: { '学習': 0, '健康': 0, '創造': 0, 'その他': 0 },
          streak: 1,
          totalFocusTime: 0,
          dailyScore: 0,
          scoreHistory: [],
          accessibilityMode: false,
          lastLogin: serverTimestamp(),
          todayLogs: [],
          habits: {
            'h1': { id: 'h1', name: 'コードレビュー', category: '学習', type: 'time', dailyValue: 0, streak: 0, xpValue: 20 },
            'h2': { id: 'h2', name: '筋トレ', category: '健康', type: 'time', dailyValue: 0, streak: 0, xpValue: 30 },
            'h3': { id: 'h3', name: '読書', category: '学習', type: 'time', dailyValue: 0, streak: 0, xpValue: 15 },
            'h4': { id: 'h4', name: '瞑想 (マインドフルネス)', category: '健康', type: 'time', dailyValue: 0, streak: 0, xpValue: 10 },
          }
        };
        setDoc(userDocRef, initialData);
      }
    }, (error) => {
        console.error("Data fetch error", error);
    });
    
    return () => unsub();
  }, [user]);

  // Handle Particle Animation
  const spawnParticles = (x: number, y: number, color: string) => {
    const newParticles = Array.from({ length: 8 }).map((_, i) => ({
      id: Date.now() + i,
      x,
      y,
      tx: (Math.random() - 0.5) * 200,
      ty: (Math.random() - 0.5) * 200
    }));
    setParticles(prev => [...prev, ...newParticles]);
    setTimeout(() => {
      setParticles(prev => prev.filter(p => p.id < Date.now() - 1000));
    }, 1000);
  };

  const toggleAccessMode = async () => {
    if (!user || !userData) return;
    const newMode = !userData.accessibilityMode;
    // Apply immediately for responsiveness
    setUserData({...userData, accessibilityMode: newMode});
    
    await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'data', 'profile'), {
      accessibilityMode: newMode
    });
  };

  // If not booted, show intro screen
  if (!isBooted) {
    return (
      <div className="w-full h-screen bg-black text-cyan-400 flex flex-col items-center justify-center font-mono relative overflow-hidden">
        <style>{styles}</style>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20"></div>
        <div className="z-10 text-center space-y-6">
          <h1 className="text-6xl font-bold tracking-tighter glitch" data-text="AETHER OS">AETHER OS</h1>
          <p className="text-sm tracking-[0.3em] text-purple-400">統合型 成長トラッキングシステム v3.7</p>
          <button 
            onClick={() => {
              audio.init();
              audio.playUI('success');
              setIsBooted(true);
            }}
            className="mt-8 px-8 py-3 border border-cyan-500 hover:bg-cyan-500 hover:text-black transition-all duration-300 uppercase tracking-widest text-sm animate-pulse"
          >
            システム起動 (BOOT)
          </button>
        </div>
      </div>
    );
  }

  const isAccessMode = userData?.accessibilityMode;

  return (
    <div className={`w-full h-screen flex flex-col relative ${isAccessMode ? 'access-mode' : ''}`}>
      <style>{styles}</style>
      
      {/* Dynamic Background */}
      <div className="liquid-bg">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
        <div className="absolute inset-0 backdrop-blur-3xl"></div>
        <div className="absolute inset-0 bg-black/40"></div>
      </div>

      {/* Particles Container */}
      {particles.map(p => (
        <div 
          key={p.id}
          className="particle w-2 h-2 rounded-full"
          style={{
            left: p.x, top: p.y,
            backgroundColor: isAccessMode ? 'var(--text)' : 'var(--primary)',
            '--tx': `${p.tx}px`,
            '--ty': `${p.ty}px`
          } as any}
        />
      ))}

      {/* Header */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-black/20 backdrop-blur-md z-20">
        <div className="flex items-center space-x-2">
          <Activity className="w-5 h-5 text-[var(--primary)]" />
          <span className="font-bold text-xl tracking-wider ui-font">AETHER</span>
        </div>
        <div className="flex items-center space-x-6">
          <div className="flex flex-col items-end">
             <span className="text-xs text-gray-400 uppercase">総合レベル</span>
             <span className="text-[var(--primary)] font-mono font-bold">LVL {userData?.level || 1}</span>
          </div>
          <div className="w-32 h-2 bg-gray-800 rounded-full overflow-hidden relative">
            <div 
              className="h-full bg-[var(--secondary)] transition-all duration-1000 ease-out relative"
              style={{ width: `${((userData?.xp || 0) / (userData?.xpToNext || 100)) * 100}%` }}
            >
              <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
            </div>
          </div>
          <button onClick={toggleAccessMode} className="p-2 hover:bg-white/10 rounded-full transition-colors" title="アクセシビリティモード">
            {isAccessMode ? <Eye className="w-5 h-5 text-yellow-400" /> : <Eye className="w-5 h-5 text-gray-500" />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden flex relative z-10">
        {/* Sidebar Navigation */}
        <nav className="w-20 border-r border-white/10 flex flex-col items-center py-8 space-y-8 bg-black/20 backdrop-blur-md">
          <NavIcon icon={<BarChart3 />} label="ホーム" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <NavIcon icon={<CheckCircle2 />} label="習慣" active={activeTab === 'habits'} onClick={() => setActiveTab('habits')} />
          <NavIcon icon={<User />} label="データ" active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} />
          <NavIcon icon={<Book />} label="説明書" active={activeTab === 'manual'} onClick={() => setActiveTab('manual')} />
        </nav>

        {/* Viewport */}
        <div className="flex-1 p-8 overflow-y-auto">
          {activeTab === 'dashboard' && <DashboardView user={user} userData={userData} audio={audio} appId={appId} />}
          {activeTab === 'habits' && <HabitsView user={user} userData={userData} spawnParticles={spawnParticles} audio={audio} appId={appId} />}
          {activeTab === 'profile' && <ProfileView userData={userData} toggleAccessMode={toggleAccessMode} />}
          {activeTab === 'manual' && <ManualView />}
        </div>
      </main>
    </div>
  );
}

// --- Sub-Components ---

const NavIcon = ({ icon, label, active, onClick }: any) => (
  <button 
    onClick={() => { audio.playUI('click'); onClick(); }}
    className={`group relative flex flex-col items-center justify-center w-14 h-14 rounded-xl transition-all duration-300 ${active ? 'bg-[var(--primary)] text-black shadow-[0_0_20px_var(--primary)]' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
  >
    {React.cloneElement(icon, { className: "w-6 h-6" })}
    <span className={`absolute -bottom-6 text-[10px] font-bold tracking-wider transition-opacity whitespace-nowrap ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
      {label}
    </span>
  </button>
);

const DailyTimeline = ({ logs }: { logs: LogEntry[] }) => {
  // Simple check for today's logs only
  const todayLogs = logs.filter(log => {
    if (!log.timestamp) return false;
    // Assuming timestamp is Firestore Timestamp
    const logDate = log.timestamp.toDate ? log.timestamp.toDate() : new Date(log.timestamp);
    const today = new Date();
    return logDate.getDate() === today.getDate() && 
           logDate.getMonth() === today.getMonth() &&
           logDate.getFullYear() === today.getFullYear();
  }).sort((a, b) => {
      const dateA = a.timestamp.toDate ? a.timestamp.toDate() : new Date(a.timestamp);
      const dateB = b.timestamp.toDate ? b.timestamp.toDate() : new Date(b.timestamp);
      return dateA.getTime() - dateB.getTime();
  });

  return (
    <div className="hud-panel p-6 rounded-2xl w-full">
      <h3 className="font-bold text-lg mb-6 flex items-center text-white">
        <Calendar className="w-5 h-5 mr-2 text-[var(--primary)]" />
        本日の活動タイムライン
      </h3>
      
      {todayLogs.length === 0 ? (
        <div className="text-center py-8 text-gray-500 border border-dashed border-white/10 rounded-xl">
          本日の活動記録はまだありません
        </div>
      ) : (
        <div className="relative pl-6 border-l border-white/10 space-y-8">
          {todayLogs.map((log, i) => {
            const date = log.timestamp.toDate ? log.timestamp.toDate() : new Date(log.timestamp);
            const timeString = date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            
            return (
              <div key={i} className="relative group">
                {/* Node */}
                <div className="absolute -left-[29px] top-1 w-3 h-3 rounded-full bg-[var(--primary)] shadow-[0_0_10px_var(--primary)] group-hover:scale-150 transition-transform"></div>
                
                {/* Content */}
                <div className="bg-white/5 p-4 rounded-lg hover:bg-white/10 transition-colors border border-white/5">
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-mono text-[var(--primary)] text-sm">{timeString}</span>
                    <span className="text-xs bg-white/10 px-2 py-0.5 rounded text-gray-400">{log.category}</span>
                  </div>
                  <div className="font-bold text-lg">{log.habitName}</div>
                  <div className="text-sm text-gray-400 flex items-center mt-2">
                    <Clock className="w-3 h-3 mr-1" />
                    {log.duration} 分間実施
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const DashboardView = ({ user, userData, audio, appId }: any) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [scoreGrade, setScoreGrade] = useState<string | null>(null);

  // Objective Evaluation Logic (Stricter)
  const calculateDailyScore = async () => {
    if (!user || !userData) return;
    setAnalyzing(true);
    audio.playUI('click');

    // Simulate AI processing
    await new Promise(r => setTimeout(r, 2000));

    let score = 0;
    
    // Logic: Time habits: 1min=1pt
    Object.values(userData.habits).forEach((h: Habit) => {
        const val = h.dailyValue || 0;
        score += val; 
    });

    const rawScore = score;
    
    // Stricter Grading
    let grade = 'C';
    if (rawScore >= 250) grade = 'S';
    else if (rawScore >= 180) grade = 'A';
    else if (rawScore >= 100) grade = 'B';

    setScoreGrade(grade);
    audio.playUI('success');

    // Safe history array creation
    const currentHistory = Array.isArray(userData.scoreHistory) ? userData.scoreHistory : [];
    const newHistory = [...currentHistory, Math.floor(rawScore)];

    // Save to Firestore
    const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'data', 'profile');
    
    try {
        await updateDoc(userDocRef, {
            dailyScore: Math.floor(rawScore),
            scoreHistory: newHistory
        });
    } catch (e) {
        console.error("Error updating score history:", e);
    }

    setAnalyzing(false);
  };

  return (
    <div className="grid grid-cols-12 gap-6 h-full max-w-6xl mx-auto pb-20">
      {/* Main Status Orb */}
      <div className="col-span-12 lg:col-span-8 flex flex-col space-y-6">
        <div className="hud-panel rounded-3xl p-8 relative flex flex-col justify-between neon-border min-h-[400px]">
          <div className="absolute top-4 right-4 flex items-center space-x-2 text-xs text-gray-400">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span>システム稼働中</span>
          </div>
          
          <div>
            <h2 className="text-3xl font-bold ui-font mb-2">成長ステータス (GROWTH STATUS)</h2>
            <p className="text-gray-400 max-w-md">日々の最適化指標の概要です。データを同期して、今日の成長スコアを算出してください。</p>
          </div>

          <div className="flex items-center justify-around py-6 flex-grow">
            <div className="text-center">
              <div className="text-5xl font-bold text-[var(--primary)] mb-2 ui-font">{userData?.streak}</div>
              <div className="text-sm text-gray-400 uppercase tracking-widest">継続日数</div>
            </div>
            
            {/* Central Visualization */}
            <div className="relative w-48 h-48 flex items-center justify-center">
              <div className="absolute inset-0 border-4 border-white/5 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-[var(--primary)] rounded-full border-t-transparent animate-spin"></div>
              <div className="text-center z-10">
                <span className="text-6xl font-bold text-white glitch" data-text={userData?.dailyScore || 0}>
                  {userData?.dailyScore || 0}
                </span>
                <div className="text-xs text-[var(--primary)] mt-1">最適化スコア</div>
              </div>
            </div>

            <div className="text-center">
              <div className="text-5xl font-bold text-[var(--secondary)] mb-2 ui-font">{userData?.totalFocusTime}</div>
              <div className="text-sm text-gray-400 uppercase tracking-widest">合計活動時間(分)</div>
            </div>
          </div>
        </div>

        {/* Action Button Area */}
        <button 
          disabled={analyzing}
          onClick={calculateDailyScore}
          className={`w-full py-6 rounded-xl font-bold text-xl tracking-widest transition-all shadow-lg transform hover:scale-[1.01] active:scale-[0.99] border border-white/10 ${analyzing ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : 'bg-gradient-to-r from-[var(--secondary)] to-[var(--primary)] text-black hover:shadow-[0_0_30px_rgba(0,240,255,0.4)]'}`}
        >
          {analyzing ? (
            <span className="flex items-center justify-center">
               <RefreshCw className="w-6 h-6 animate-spin mr-3" />
               生体データ分析中...
            </span>
          ) : (
            <span className="flex items-center justify-center">
               <Activity className="w-6 h-6 mr-3" />
               同期 & 評価を実行 (SYNC NOW)
            </span>
          )}
        </button>

        {/* Timeline Component Added Here */}
        <DailyTimeline logs={userData?.todayLogs || []} />
      </div>

      {/* Side Stats */}
      <div className="col-span-12 lg:col-span-4 space-y-6">
        <div className="hud-panel rounded-3xl p-6 h-full min-h-[300px] flex flex-col items-center justify-center text-center">
           {scoreGrade ? (
             <div className="animate-bounce">
               <div className="text-sm text-gray-400 mb-2">本日の評価ランク</div>
               <div className="text-8xl font-black text-transparent bg-clip-text bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] glitch" data-text={scoreGrade}>
                 {scoreGrade}
               </div>
               <div className="mt-4 text-xs text-green-400 border border-green-400/30 px-3 py-1 rounded-full">
                 {scoreGrade === 'S' ? '極めて優秀なパフォーマンス' : scoreGrade === 'A' ? '素晴らしい成果です' : '改善の余地があります'}
               </div>
             </div>
           ) : (
             <div className="text-gray-500">
               <Shield className="w-12 h-12 mx-auto mb-4 opacity-50" />
               <p>本日の評価はまだありません。</p>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};

const HabitsView = ({ user, userData, spawnParticles, audio, appId }: any) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState('学習');
  
  // Timer Modal State
  const [timerModalOpen, setTimerModalOpen] = useState(false);
  const [targetHabitId, setTargetHabitId] = useState<string | null>(null);
  const [targetHabitName, setTargetHabitName] = useState('');
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const timerIntervalRef = useRef<any>(null);

  // Manual Input State
  const [inputModalOpen, setInputModalOpen] = useState(false);
  const [inputTimeValue, setInputTimeValue] = useState('30');

  useEffect(() => {
    if (isTimerRunning) {
      // Start noise when timer runs
      audio.toggleFocusNoise(true);
      timerIntervalRef.current = setInterval(() => {
        setTimerSeconds(prev => prev + 1);
      }, 1000);
    } else {
      // Stop noise when timer pauses or stops
      audio.toggleFocusNoise(false);
      clearInterval(timerIntervalRef.current);
    }
    return () => {
        clearInterval(timerIntervalRef.current);
    };
  }, [isTimerRunning]);

  // Clean up noise when modal closes unexpectedly
  useEffect(() => {
      if (!timerModalOpen) {
          audio.toggleFocusNoise(false);
      }
  }, [timerModalOpen]);

  const initiateHabit = (habitId: string, e: any) => {
     if (!userData) return;
     const habit = userData.habits[habitId];

     // Always open choice: Timer or Manual Input
     setTargetHabitId(habitId);
     setTargetHabitName(habit.name);
  };

  const commitHabitUpdate = async (habitId: string, addedValue: number, e?: any) => {
    if (!user || !userData) return;
    const habit = userData.habits[habitId];

    // Visual & Audio Feedback
    audio.playUI('success');
    if (e) {
        const rect = e.target.getBoundingClientRect();
        spawnParticles(rect.left + rect.width / 2, rect.top + rect.height / 2);
    }

    // Update Firestore
    const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'data', 'profile');
    
    const currentValue = habit.dailyValue || 0;
    const newValue = currentValue + addedValue;
    const newStreak = currentValue === 0 ? habit.streak + 1 : habit.streak;

    const newHabits = {
      ...userData.habits,
      [habitId]: {
        ...habit,
        dailyValue: newValue,
        streak: newStreak
      }
    };

    // Calculate XP
    const xpGain = Math.floor(addedValue / 1); // 1min = 1xp
    let newXp = userData.xp + xpGain;
    
    // Category XP
    const currentCategoryXp = userData.categoryXp || {};
    const category = habit.category || 'その他';
    const newCategoryXp = {
        ...currentCategoryXp,
        [category]: (currentCategoryXp[category] || 0) + xpGain
    };

    let newLevel = userData.level;
    let newXpToNext = userData.xpToNext;

    if (newXp >= userData.xpToNext) {
      newLevel += 1;
      newXp = newXp - userData.xpToNext;
      newXpToNext = Math.floor(newXpToNext * 1.2);
    }

    // Add Log for Timeline
    const newLog: LogEntry = {
        id: `log_${Date.now()}`,
        habitName: habit.name,
        category: habit.category,
        timestamp: Timestamp.now(),
        duration: addedValue
    };
    const newLogs = [...(userData.todayLogs || []), newLog];

    // Update totalFocusTime as well to reflect total activity
    await updateDoc(userDocRef, {
      habits: newHabits,
      xp: newXp,
      level: newLevel,
      xpToNext: newXpToNext,
      categoryXp: newCategoryXp,
      todayLogs: newLogs,
      totalFocusTime: increment(addedValue)
    });
  };

  const startTimer = () => {
      setTimerSeconds(0);
      setIsTimerRunning(false);
      setTimerModalOpen(true);
      // targetHabitId already set
  };

  const openManualInput = () => {
      setInputTimeValue('30');
      setInputModalOpen(true);
  };

  const finishTimer = () => {
      setIsTimerRunning(false);
      const minutes = Math.ceil(timerSeconds / 60);
      if (minutes > 0 && targetHabitId) {
          commitHabitUpdate(targetHabitId, minutes);
      }
      setTimerModalOpen(false);
      setTargetHabitId(null);
  };

  const finishManualInput = () => {
      const val = parseInt(inputTimeValue);
      if (isNaN(val) || val <= 0) {
          alert("有効な時間を入力してください");
          return;
      }
      if (targetHabitId) {
          commitHabitUpdate(targetHabitId, val);
      }
      setInputModalOpen(false);
      setTargetHabitId(null);
  };

  const formatTimer = (secs: number) => {
      const h = Math.floor(secs / 3600);
      const m = Math.floor((secs % 3600) / 60);
      const s = secs % 60;
      return `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
  };

  const deleteHabit = async (habitId: string, e: any) => {
      e.stopPropagation();
      if (!confirm('この習慣を削除しますか？')) return;
      
      const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'data', 'profile');
      await updateDoc(userDocRef, {
          [`habits.${habitId}`]: deleteField()
      });
  };

  const addNewHabit = async () => {
    if (!newHabitName.trim()) return;
    
    const newId = `h${Date.now()}`;
    const newHabit: Habit = {
        id: newId,
        name: newHabitName,
        category: newHabitCategory,
        type: 'time', // Enforced time
        dailyValue: 0,
        streak: 0,
        xpValue: 20
    };

    const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'data', 'profile');
    await updateDoc(userDocRef, {
        [`habits.${newId}`]: newHabit
    });

    setNewHabitName('');
    setIsAdding(false);
    audio.playUI('success');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20 relative">
      
      {/* Choice Modal (Timer or Manual) - Simple Overlay when ID selected but no specific modal open yet */}
      {targetHabitId && !timerModalOpen && !inputModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
             <div className="hud-panel p-8 rounded-2xl border border-[var(--primary)] w-full max-w-sm animate-in zoom-in-95 flex flex-col items-center">
                 <h3 className="text-xl font-bold mb-6 text-center">{targetHabitName} の記録</h3>
                 <div className="grid grid-cols-1 gap-4 w-full">
                     <button 
                        onClick={startTimer}
                        className="py-4 rounded-xl bg-[var(--primary)] text-black font-bold flex items-center justify-center hover:bg-white transition-colors"
                     >
                         <Clock className="w-5 h-5 mr-3" />
                         タイマーで計測する
                     </button>
                     <button 
                        onClick={openManualInput}
                        className="py-4 rounded-xl border border-white/20 hover:bg-white/10 transition-colors flex items-center justify-center"
                     >
                         <Hash className="w-5 h-5 mr-3" />
                         時間を手動入力する
                     </button>
                 </div>
                 <button onClick={() => setTargetHabitId(null)} className="mt-6 text-gray-500 text-sm hover:text-white">キャンセル</button>
             </div>
          </div>
      )}

      {/* Timer Modal */}
      {timerModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
              <div className="hud-panel p-8 rounded-2xl border border-[var(--primary)] w-full max-w-md animate-in zoom-in-95 flex flex-col items-center">
                  <h3 className="text-2xl font-bold mb-2 flex items-center">
                      <Clock className="w-6 h-6 mr-2 text-[var(--primary)]" />
                      実行中: {targetHabitName}
                  </h3>
                  
                  <div className="text-6xl font-mono font-bold my-8 text-white tabular-nums tracking-wider">
                      {formatTimer(timerSeconds)}
                  </div>

                  <div className="grid grid-cols-2 gap-4 w-full mb-4">
                      {!isTimerRunning ? (
                          <button 
                             onClick={() => setIsTimerRunning(true)}
                             className="py-4 rounded-xl bg-green-500 text-black font-bold flex items-center justify-center hover:bg-green-400 transition-colors"
                          >
                              <Play className="w-6 h-6 mr-2" />
                              再開
                          </button>
                      ) : (
                          <button 
                             onClick={() => setIsTimerRunning(false)}
                             className="py-4 rounded-xl bg-yellow-500 text-black font-bold flex items-center justify-center hover:bg-yellow-400 transition-colors"
                          >
                              <Pause className="w-6 h-6 mr-2" />
                              一時停止
                          </button>
                      )}
                      
                      <button 
                        onClick={finishTimer}
                        className="py-4 rounded-xl bg-[var(--primary)] text-black font-bold flex items-center justify-center hover:bg-white transition-colors"
                      >
                          <StopCircle className="w-6 h-6 mr-2" />
                          完了
                      </button>
                  </div>
                  <div className="text-center text-xs text-gray-400 mb-2 animate-pulse">
                      {isTimerRunning ? '♪ バイノーラル・ニューラルリンク同調中...' : '一時停止中'}
                  </div>
                  <button onClick={() => setTimerModalOpen(false)} className="text-gray-500 text-sm hover:text-white">キャンセル</button>
              </div>
          </div>
      )}

      {/* Manual Input Modal */}
      {inputModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
              <div className="hud-panel p-8 rounded-2xl border border-[var(--primary)] w-full max-w-md animate-in zoom-in-95">
                  <div className="flex justify-between items-center mb-6">
                      <h3 className="text-xl font-bold flex items-center">
                          <Clock className="w-5 h-5 mr-2 text-[var(--primary)]" />
                          実施時間の入力
                      </h3>
                      <button onClick={() => setInputModalOpen(false)}><X className="w-6 h-6 hover:text-red-500" /></button>
                  </div>
                  <div className="mb-6">
                      <label className="block text-sm text-gray-400 mb-2">実施時間 (分)</label>
                      <input 
                        type="number" 
                        value={inputTimeValue}
                        onChange={(e) => setInputTimeValue(e.target.value)}
                        className="w-full bg-black/50 border border-white/20 rounded-xl p-4 text-2xl text-center text-white focus:border-[var(--primary)] outline-none font-mono"
                        autoFocus
                      />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                      <button 
                        onClick={() => setInputModalOpen(false)}
                        className="py-3 rounded-lg border border-white/10 hover:bg-white/5 transition-colors"
                      >
                          キャンセル
                      </button>
                      <button 
                        onClick={finishManualInput}
                        className="py-3 rounded-lg bg-[var(--primary)] text-black font-bold hover:bg-white transition-colors"
                      >
                          確定
                      </button>
                  </div>
              </div>
          </div>
      )}

      <div className="flex justify-between items-end">
        <div>
            <h2 className="text-4xl font-bold mb-2">習慣プロトコル</h2>
            <p className="text-gray-400">すべてのプロトコルは時間単位で計測されます。</p>
        </div>
        <button 
            onClick={() => setIsAdding(!isAdding)}
            className="flex items-center space-x-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition-colors text-sm"
        >
            <Plus className="w-4 h-4" />
            <span>習慣を追加</span>
        </button>
      </div>

      {isAdding && (
          <div className="hud-panel p-6 rounded-2xl border border-[var(--primary)] animate-in fade-in slide-in-from-top-4">
              <h3 className="text-lg font-bold mb-4">新規プロトコル定義</h3>
              <div className="flex flex-col gap-4">
                  <div className="flex flex-col md:flex-row gap-4">
                    <input 
                        type="text" 
                        placeholder="習慣名 (例: 英単語学習)"
                        value={newHabitName}
                        onChange={(e) => setNewHabitName(e.target.value)}
                        className="flex-1 bg-black/50 border border-white/20 rounded p-3 text-white focus:border-[var(--primary)] outline-none"
                    />
                    <select 
                        value={newHabitCategory}
                        onChange={(e) => setNewHabitCategory(e.target.value)}
                        className="bg-black/50 border border-white/20 rounded p-3 text-white outline-none"
                    >
                        <option value="学習">学習</option>
                        <option value="健康">健康</option>
                        <option value="創造">創造</option>
                        <option value="その他">その他</option>
                    </select>
                  </div>
                  
                  <div className="flex justify-end pt-4">
                      <button 
                        onClick={addNewHabit}
                        className="bg-[var(--primary)] text-black font-bold px-8 py-2 rounded hover:bg-white transition-colors"
                      >
                          登録
                      </button>
                  </div>
              </div>
          </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {userData && Object.values(userData.habits).map((habit: any) => (
          <div 
            key={habit.id}
            onClick={(e) => initiateHabit(habit.id, e)}
            className={`
              relative p-6 rounded-2xl border transition-all duration-100 cursor-pointer overflow-hidden group select-none active:scale-[0.98]
              ${habit.dailyValue > 0
                ? 'bg-[var(--success)]/10 border-[var(--success)]' 
                : 'bg-white/5 border-white/10 hover:border-[var(--primary)] hover:bg-white/10'}
            `}
          >
            <div className="flex items-center justify-between z-10 relative">
              <div className="flex items-center space-x-4">
                <div className={`
                  w-12 h-12 rounded-full flex items-center justify-center transition-colors
                  ${habit.dailyValue > 0 ? 'bg-[var(--success)] text-black' : 'bg-white/10 text-gray-400'}
                `}>
                  {habit.dailyValue > 0 ? <CheckCircle2 className="w-6 h-6" /> : <Target className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className={`text-lg font-bold ${habit.dailyValue > 0 ? 'text-[var(--success)]' : 'text-white'}`}>{habit.name}</h3>
                  <div className="text-xs text-gray-500 uppercase tracking-wider flex items-center mt-1">
                    <Zap className="w-3 h-3 mr-1" />
                    {habit.category} • 時間計測
                  </div>
                </div>
              </div>
              
              <div className="flex flex-col items-end space-y-1">
                 <button 
                    onClick={(e) => deleteHabit(habit.id, e)}
                    className="text-gray-600 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="削除"
                 >
                     <Trash2 className="w-4 h-4" />
                 </button>
                <div className="text-right">
                    <div className="text-2xl font-bold ui-font flex items-center justify-end">
                        {habit.dailyValue > 0 && (
                            <span className="text-sm mr-2 text-[var(--success)]">
                                {habit.dailyValue} min
                            </span>
                        )}
                        {habit.streak}
                    </div>
                    <div className="text-[10px] text-gray-500">STREAK</div>
                </div>
              </div>
            </div>
            {/* Background Fill Animation */}
            <div className={`absolute inset-0 bg-[var(--success)]/20 transition-transform duration-500 origin-left ${habit.dailyValue > 0 ? 'scale-x-100' : 'scale-x-0'}`}></div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ProfileView = ({ userData, toggleAccessMode }: any) => {
  return (
    <div className="max-w-2xl mx-auto">
       <h2 className="text-3xl font-bold mb-6">ユーザーデータ</h2>
       
       <div className="space-y-6">
         
         <div className="hud-panel p-6 rounded-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
                <div>
                    <h3 className="font-bold text-lg">ユニバーサルデザインモード</h3>
                    <p className="text-xs text-gray-400">視認性を高めるハイコントラスト配色に切り替えます</p>
                </div>
                <button 
                    onClick={toggleAccessMode}
                    className={`px-4 py-2 rounded text-xs font-bold transition-colors ${userData?.accessibilityMode ? 'bg-yellow-400 text-black' : 'bg-gray-800 text-gray-500 hover:bg-gray-700'}`}
                >
                    {userData?.accessibilityMode ? 'ON (有効)' : 'OFF (無効)'}
                </button>
            </div>

            {/* Category XP Status */}
            <div>
                <h3 className="font-bold text-lg mb-4 flex items-center">
                    <Target className="w-5 h-5 mr-2 text-[var(--primary)]" />
                    スキル別熟練度
                </h3>
                <div className="grid grid-cols-2 gap-4">
                    {userData && userData.categoryXp && Object.entries(userData.categoryXp).map(([category, xp]) => (
                        <div key={category} className="bg-black/40 p-3 rounded-lg border border-white/10">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm font-bold text-gray-300">{category}</span>
                                <span className="text-xs text-[var(--primary)]">{(xp as number)} XP</span>
                            </div>
                            <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden">
                                <div 
                                    className="h-full bg-[var(--primary)]" 
                                    style={{ width: `${Math.min(((xp as number) / 1000) * 100, 100)}%` }} // Arbitrary max 1000 for visual
                                ></div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
         </div>

         <div className="hud-panel p-6 rounded-2xl">
           <h3 className="font-bold text-lg mb-4 flex items-center">
               <Activity className="w-5 h-5 mr-2 text-[var(--secondary)]" />
               スコア履歴 (直近10件)
           </h3>
           
           <div className="relative h-48 w-full bg-black/30 rounded-lg p-4 flex items-end justify-between space-x-2 border border-white/5">
             {/* Grid Lines */}
             <div className="absolute inset-0 flex flex-col justify-between p-4 pointer-events-none">
                 <div className="border-t border-white/10 w-full h-px"></div>
                 <div className="border-t border-white/10 w-full h-px"></div>
                 <div className="border-t border-white/10 w-full h-px"></div>
             </div>

             {userData?.scoreHistory?.slice(-10).map((score: number, i: number) => {
               // Normalizing height visually for 250 max
               const visualScore = Math.min(score, 300);
               const height = Math.max((visualScore / 300) * 100, 5); 
               
               let barColor = 'from-[var(--secondary)] to-[var(--primary)]';
               if (score >= 250) barColor = 'from-purple-500 to-pink-500';

               return (
                <div key={i} className="flex-1 flex flex-col justify-end group relative z-10 h-full">
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] text-gray-500 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">{score}</span>
                    <div 
                        className={`bg-gradient-to-t ${barColor} rounded-t hover:brightness-125 transition-all w-full relative`}
                        style={{ height: `${height}%` }}
                    >
                        <div className="absolute top-0 left-0 w-full h-1 bg-white/50"></div>
                    </div>
                  </div>
                </div>
               );
             })}
             
             {(!userData?.scoreHistory || userData.scoreHistory.length === 0) && (
                 <div className="absolute inset-0 flex items-center justify-center text-gray-500">
                     データがまだ記録されていません
                 </div>
             )}
           </div>
         </div>
       </div>
    </div>
  );
};

const ManualView = () => {
  const sections = [
    {
      title: "本アプリの目的 (Purpose)",
      icon: <Target className="w-5 h-5 text-red-500" />,
      content: (
        <>
          <p className="mb-2">
            本システムは、現代社会を生き抜くために必要な「自己成長」を、AIと行動データに基づいて効率化・可視化するための統合プラットフォームです。
          </p>
          <ul className="list-disc list-inside space-y-1 text-gray-400 text-sm">
            <li><span className="text-white">一元管理:</span> 学習・健康・創造といった異なる目標を1つのダッシュボードで管理し、人生のポートフォリオを最適化します。</li>
            <li><span className="text-white">客観評価:</span> 主観的な「頑張ったつもり」を排除し、投下した時間（分）に基づく明確なスコアで成長を測定します。</li>
            <li><span className="text-white">キャリア形成:</span> 日々の積み重ねをデジタルデータとして蓄積することで、面接や自己PRで提示できる説得力のある実績を作ります。</li>
          </ul>
        </>
      )
    },
    {
      title: "習慣プロトコル (Habits)",
      icon: <CheckCircle2 className="w-5 h-5 text-[var(--success)]" />,
      content: (
        <>
          <p className="mb-2">
            すべての習慣は「時間（分）」単位で計測されます。項目をタップすると、以下の2つの入力方法を選択できます。
          </p>
          <ul className="list-disc list-inside space-y-1 text-gray-400 text-sm">
            <li><span className="text-white">タイマー計測:</span> リアルタイムで実行時間を計測します。計測中は自動的に「バイノーラル・ブラウンノイズ」が再生され、深い集中状態（ゾーン）への没入を支援します。</li>
            <li><span className="text-white">手動入力:</span> すでに完了したタスクの時間を後から記録する場合に使用します。</li>
          </ul>
        </>
      )
    },
    {
      title: "ニューラルリンク & 集中支援",
      icon: <Brain className="w-5 h-5 text-[var(--secondary)]" />,
      content: (
        <>
          <p className="mb-2">
            習慣のタイマー実行時には、脳波を調整し集中力を高める特殊音響が再生されます。
          </p>
          <ul className="list-disc list-inside space-y-1 text-gray-400 text-sm">
            <li><span className="text-white">バイノーラルビート:</span> 左右の耳に異なる周波数の音を流すことで、脳波を集中に適した状態（ガンマ波・ベータ波など）へ誘導します。</li>
            <li><span className="text-white">ブラウンノイズ:</span> ホワイトノイズよりも低音が強調された自然界に近い音（滝の音など）で、周囲の雑音をかき消し、心を落ち着かせる効果があります。</li>
          </ul>
        </>
      )
    },
    {
      title: "成長スコアと評価 (S〜Cランク)",
      icon: <BarChart3 className="w-5 h-5 text-yellow-400" />,
      content: (
        <>
          <p className="mb-2">
            1日の終わりにホーム画面の「同期 & 評価」ボタンを押すことで、その日の活動が確定・評価されます。
          </p>
          <div className="bg-black/40 p-3 rounded-lg border border-white/10 text-sm mt-2">
            <div className="grid grid-cols-2 gap-2 mb-2 border-b border-white/10 pb-2">
              <span className="text-gray-400">計算式</span>
              <span className="text-white text-right">1分 = 1ポイント (XP)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <span className="text-[var(--primary)] font-bold">Sランク</span>
              <span className="text-right">250pt以上 (4時間10分以上)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <span className="text-green-400 font-bold">Aランク</span>
              <span className="text-right">180pt以上 (3時間以上)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <span className="text-yellow-400 font-bold">Bランク</span>
              <span className="text-right">100pt以上 (1時間40分以上)</span>
            </div>
          </div>
        </>
      )
    },
    {
      title: "データの可視化と活用",
      icon: <Clock className="w-5 h-5 text-[var(--primary)]" />,
      content: (
        <>
          <p className="mb-2">
            <span className="text-white font-bold">活動タイムライン:</span> ホーム画面下部には、いつ何をどれくらい行ったかが時系列で表示されます。生活リズムの乱れや、時間の使い方の癖を把握するのに役立ちます。
          </p>
          <p>
            <span className="text-white font-bold">スキル別熟練度:</span> データ画面では、「学習」「健康」「創造」といったカテゴリーごとの蓄積経験値を確認でき、バランスの良い成長を目指せます。
          </p>
        </>
      )
    }
  ];

  return (
    <div className="max-w-4xl mx-auto pb-10">
      <div className="mb-8">
        <h2 className="text-4xl font-bold mb-2 flex items-center">
          <Book className="w-8 h-8 mr-3 text-[var(--primary)]" />
          オペレーション・マニュアル v4.0
        </h2>
        <p className="text-gray-400">システムの基本操作と機能仕様書</p>
      </div>

      <div className="space-y-6">
        {sections.map((section, idx) => (
          <div key={idx} className="hud-panel p-6 rounded-2xl border-l-4 border-[var(--primary)]">
            <h3 className="text-xl font-bold mb-3 flex items-center ui-font text-white">
              <span className="bg-white/10 p-2 rounded-lg mr-3">{section.icon}</span>
              {section.title}
            </h3>
            <div className="text-gray-300 leading-relaxed pl-12">
              {section.content}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};