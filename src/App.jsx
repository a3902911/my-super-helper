import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  serverTimestamp,
  deleteDoc,
  writeBatch
} from 'firebase/firestore';
import { 
  Star, 
  CheckCircle2, 
  XCircle, 
  Trophy, 
  BookOpen, 
  BedDouble, 
  Trash2, 
  Tv, 
  Gamepad2, 
  IceCream,
  Lock,
  History,
  PlusCircle,
  LogOut,
  Wifi,
  WifiOff,
  BarChart3,
  Settings,
  Utensils,
  Shirt,
  Bike,
  Music,
  Smile,
  Gift,
  Users,
  User,
  Baby,
  Cat
} from 'lucide-react';

// --- Firebase Configuration ---
// 【請注意】這行是預設設定，貼上後請記得換成您自己的 Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAta6sbY6lT9_uzcLY8any35w3dEmdPEzc",
  authDomain: "super-helper-v2.firebaseapp.com",
  projectId: "super-helper-v2",
  storageBucket: "super-helper-v2.firebasestorage.app",
  messagingSenderId: "963910382762",
  appId: "1:963910382762:web:30ff50d98a09e74c0eccd3",
  measurementId: "G-GN4QGZ8EYF"
};

// 初始化 Firebase (這裡稍微修改了一下，讓它符合 App 的需求)
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);      // 這是登入功能需要的
const db = getFirestore(app);   // 這是資料庫需要的
const appId = "my-family-app-v1"; // 給這個 App 一個固定的名字

// --- Constants & Mapping ---
const DEFAULT_PIN = "1234";

const ICON_MAP = {
  'bed': <BedDouble size={24} />,
  'book': <BookOpen size={24} />,
  'clean': <CheckCircle2 size={24} />,
  'toy': <Trophy size={24} />,
  'star': <Star size={24} />,
  'tv': <Tv size={24} />,
  'game': <Gamepad2 size={24} />,
  'food': <IceCream size={24} />,
  'utensils': <Utensils size={24} />,
  'shirt': <Shirt size={24} />,
  'bike': <Bike size={24} />,
  'music': <Music size={24} />,
  'smile': <Smile size={24} />,
  'gift': <Gift size={24} />,
};

const DEFAULT_TASKS = [
  { title: '折棉被', points: 10, iconKey: 'bed' },
  { title: '寫完功課', points: 20, iconKey: 'book' },
  { title: '幫忙洗碗', points: 15, iconKey: 'clean' },
  { title: '整理玩具', points: 10, iconKey: 'toy' },
  { title: '考試 100 分', points: 50, iconKey: 'star' },
];

const DEFAULT_REWARDS = [
  { title: '看電視 30 分鐘', cost: 30, iconKey: 'tv' },
  { title: '玩電動 30 分鐘', cost: 40, iconKey: 'game' },
  { title: '吃點心/冰淇淋', cost: 20, iconKey: 'food' },
  { title: '零用錢 10 元', cost: 100, iconKey: 'star' },
];

const AVATAR_COLORS = [
  'bg-blue-500', 'bg-pink-500', 'bg-green-500', 'bg-orange-500', 'bg-purple-500'
];

export default function SuperHelperApp() {
  const [user, setUser] = useState(null);
  
  // Views: 'profile-select', 'child', 'child-stats', 'parent', 'parent-settings', 'login'
  const [view, setView] = useState('profile-select'); 
  
  const [activities, setActivities] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [children, setChildren] = useState([]);
  
  const [selectedChild, setSelectedChild] = useState(null); // Object {id, name, color}
  const [loading, setLoading] = useState(true);
  
  // Inputs
  const [pinInput, setPinInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  
  // Settings Inputs
  const [newItemName, setNewItemName] = useState("");
  const [newItemPoints, setNewItemPoints] = useState("");
  const [newItemIcon, setNewItemIcon] = useState("star");
  
  // New Child Input
  const [newChildName, setNewChildName] = useState("");

  // --- Auth & Init ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Login failed:", err);
        setLoading(false);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) setLoading(false);
      setTimeout(() => setLoading(false), 2000);
    });
    return () => unsubscribe();
  }, []);

  // --- Data Fetching ---
  useEffect(() => {
    if (!user) return;

    // 1. Fetch Activities (All history)
    const unsubActivities = onSnapshot(
      collection(db, 'artifacts', appId, 'users', user.uid, 'activities'),
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setActivities(data);
      }
    );

    // 2. Fetch Tasks
    const tasksRef = collection(db, 'artifacts', appId, 'users', user.uid, 'tasks');
    const unsubTasks = onSnapshot(tasksRef, (snapshot) => {
      if (snapshot.empty) {
        const batch = writeBatch(db);
        DEFAULT_TASKS.forEach(task => batch.set(doc(tasksRef), task));
        batch.commit().catch(console.error);
      } else {
        setTasks(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      }
    });

    // 3. Fetch Rewards
    const rewardsRef = collection(db, 'artifacts', appId, 'users', user.uid, 'rewards');
    const unsubRewards = onSnapshot(rewardsRef, (snapshot) => {
      if (snapshot.empty) {
        const batch = writeBatch(db);
        DEFAULT_REWARDS.forEach(reward => batch.set(doc(rewardsRef), reward));
        batch.commit().catch(console.error);
      } else {
        setRewards(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      }
    });

    // 4. Fetch Children Profiles
    const childrenRef = collection(db, 'artifacts', appId, 'users', user.uid, 'children');
    const unsubChildren = onSnapshot(childrenRef, (snapshot) => {
      // If empty, we don't create default immediately to avoid flash, wait for user action or handle gracefully
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setChildren(list);
    });

    return () => {
      unsubActivities();
      unsubTasks();
      unsubRewards();
      unsubChildren();
    };
  }, [user]);

  // --- Helpers ---

  const getChildBalance = (childId) => {
    return activities
      .filter(a => a.childId === childId && a.status === 'approved')
      .reduce((acc, curr) => curr.type === 'earn' ? acc + curr.points : acc - curr.points, 0);
  };

  // --- Handlers ---

  const handleAddChild = async () => {
    if (!newChildName.trim()) return;
    const color = AVATAR_COLORS[children.length % AVATAR_COLORS.length];
    await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'children'), {
      name: newChildName,
      color: color,
      createdAt: serverTimestamp()
    });
    setNewChildName("");
  };

  const handleDeleteChild = async (id) => {
    if(confirm("確定刪除這位小朋友嗎？相關紀錄可能無法正確顯示。")) {
      await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'children', id));
    }
  };

  const handleSelectChild = (child) => {
    setSelectedChild(child);
    setView('child');
  };

  const handleSubmitActivity = async (title, points, type) => {
    if (!user || !selectedChild) return;
    const currentBalance = getChildBalance(selectedChild.id);
    
    if (type === 'spend' && currentBalance < points) {
      alert("金幣不夠喔！");
      return;
    }
    try {
      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'activities'), {
        title, 
        points: parseInt(points), 
        type, 
        status: 'pending',
        childId: selectedChild.id,
        childName: selectedChild.name,
        createdAt: serverTimestamp()
      });
      if (navigator.vibrate) navigator.vibrate(100);
      alert("已送出申請！");
    } catch (e) { console.error(e); }
  };

  const handleProcess = async (id, status) => {
    await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'activities', id), { status });
  };

  const handleDelete = async (id) => {
    if(confirm("確定刪除？")) await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'activities', id));
  };

  const handleAddItem = async (collectionName) => {
    if (!newItemName || !newItemPoints) return;
    await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, collectionName), {
      title: newItemName,
      points: parseInt(newItemPoints),
      iconKey: newItemIcon
    });
    setNewItemName("");
    setNewItemPoints("");
    setNewItemIcon("star");
  };

  const handleDeleteConfigItem = async (collectionName, id) => {
    if(confirm("確定刪除這個項目嗎？")) {
      await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, collectionName, id));
    }
  };

  const handleParentLogin = () => {
    if (pinInput === DEFAULT_PIN) {
      setView('parent');
      setPinInput("");
      setErrorMsg("");
    } else {
      setErrorMsg("密碼錯誤");
    }
  };

  // --- Views ---

  if (loading) return <div className="min-h-screen flex justify-center items-center bg-yellow-50 text-xl font-bold text-yellow-600">載入中...</div>;

  // VIEW: Profile Select (Startup Screen)
  if (view === 'profile-select') {
    return (
      <div className="min-h-screen bg-yellow-50 flex flex-col items-center justify-center p-6 font-sans">
        <h1 className="text-3xl font-bold text-yellow-800 mb-8">你是誰？</h1>
        
        {/* Children List */}
        <div className="grid grid-cols-2 gap-6 w-full max-w-md mb-10">
          {children.map(child => (
            <button 
              key={child.id} 
              onClick={() => handleSelectChild(child)}
              className="bg-white p-6 rounded-3xl shadow-lg hover:scale-105 transition transform flex flex-col items-center gap-3"
            >
              <div className={`w-20 h-20 rounded-full ${child.color || 'bg-blue-500'} flex items-center justify-center text-white shadow-md`}>
                <User size={40} />
              </div>
              <span className="text-xl font-bold text-gray-700">{child.name}</span>
              <span className="text-sm bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full font-bold">
                ${getChildBalance(child.id)}
              </span>
            </button>
          ))}
          
          {/* Add Child Placeholder if empty */}
          {children.length === 0 && (
             <div className="col-span-2 text-center text-gray-500 py-4 bg-white/50 rounded-xl border-2 border-dashed border-gray-300">
               還沒有建立檔案<br/>請先請爸爸媽媽設定
             </div>
          )}
        </div>

        {/* Parent Button */}
        <button onClick={() => setView('login')} className="flex items-center text-gray-500 font-bold bg-gray-200 px-6 py-3 rounded-full hover:bg-gray-300 transition">
          <Lock size={18} className="mr-2" /> 家長專區
        </button>
      </div>
    );
  }

  // VIEW: Login
  if (view === 'login') {
    return (
      <div className="min-h-screen bg-yellow-50 flex flex-col items-center justify-center p-6">
        <div className="bg-white w-full max-w-sm p-8 rounded-3xl shadow-xl text-center">
           <button onClick={() => setView('profile-select')} className="absolute top-6 left-6 text-gray-400"><LogOut/></button>
          <div className="mx-auto bg-indigo-100 w-16 h-16 rounded-full flex items-center justify-center text-indigo-600 mb-4">
            <Lock size={32} />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-6">家長專區</h2>
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            maxLength={4}
            className="text-center text-4xl tracking-widest w-40 border-b-2 border-indigo-300 mb-6 outline-none py-2 bg-transparent"
            placeholder="••••"
          />
          {errorMsg && <p className="text-red-500 mb-4">{errorMsg}</p>}
          <button onClick={handleParentLogin} className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold shadow-lg">進入</button>
        </div>
      </div>
    );
  }

  // VIEW: Child Statistics
  if (view === 'child-stats' && selectedChild) {
    const childActs = activities.filter(a => a.childId === selectedChild.id && a.status === 'approved');
    const earnedTotal = childActs.filter(a => a.type === 'earn').reduce((a,b) => a+b.points, 0);
    const spentTotal = childActs.filter(a => a.type === 'spend').reduce((a,b) => a+b.points, 0);
    
    return (
      <div className="min-h-screen bg-blue-50 pb-10 font-sans">
        <div className={`${selectedChild.color || 'bg-blue-500'} p-6 text-white rounded-b-3xl shadow-lg sticky top-0 z-10`}>
          <div className="flex justify-between items-center">
            <button onClick={() => setView('child')} className="bg-white/20 p-2 rounded-full hover:bg-white/30">
              <LogOut size={20} />
            </button>
            <h1 className="text-xl font-bold">{selectedChild.name} 的紀錄</h1>
            <div className="w-8"></div>
          </div>
          <div className="flex mt-6 justify-around text-center">
            <div>
              <p className="text-white/80 text-sm mb-1">總共賺了</p>
              <p className="text-3xl font-black">{earnedTotal}</p>
            </div>
            <div className="w-px bg-white/40"></div>
            <div>
              <p className="text-white/80 text-sm mb-1">總共花費</p>
              <p className="text-3xl font-black">{spentTotal}</p>
            </div>
          </div>
        </div>

        <div className="p-4 max-w-md mx-auto space-y-6">
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <h3 className="p-4 font-bold text-gray-700 border-b border-gray-100">詳細紀錄表</h3>
            <div className="max-h-[60vh] overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-500">
                  <tr>
                    <th className="p-3 font-medium">日期</th>
                    <th className="p-3 font-medium">項目</th>
                    <th className="p-3 font-medium text-right">分數</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {childActs.length === 0 ? (
                    <tr><td colSpan="3" className="p-4 text-center text-gray-400">還沒有紀錄喔</td></tr>
                  ) : (
                    childActs.map(act => (
                      <tr key={act.id}>
                        <td className="p-3 text-gray-500">
                          {act.createdAt ? new Date(act.createdAt.seconds * 1000).toLocaleDateString('zh-TW', {month: 'numeric', day: 'numeric'}) : '-'}
                        </td>
                        <td className="p-3 text-gray-800 font-medium">{act.title}</td>
                        <td className={`p-3 text-right font-bold ${act.type === 'earn' ? 'text-yellow-600' : 'text-indigo-600'}`}>
                          {act.type === 'earn' ? '+' : '-'}{act.points}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // VIEW: Child Main
  if (view === 'child' && selectedChild) {
    const currentBalance = getChildBalance(selectedChild.id);
    
    return (
      <div className="min-h-screen bg-yellow-50 pb-20 font-sans">
        <div className="bg-yellow-400 p-6 rounded-b-[3rem] shadow-lg text-center relative transition-all duration-500">
          {/* Top Bar */}
          <div className="absolute top-4 left-4 flex gap-2">
             <button onClick={() => setView('profile-select')} className="bg-white/30 p-2 rounded-full text-yellow-900 hover:bg-white/50 transition flex items-center font-bold text-xs">
                <Users size={16} className="mr-1"/> 換人
             </button>
             <button onClick={() => setView('child-stats')} className="bg-white/30 p-2 rounded-full text-yellow-900 hover:bg-white/50 transition" title="我的紀錄">
                <BarChart3 size={20} />
             </button>
          </div>
          
          {/* Big Avatar Display */}
          <div className={`mx-auto w-16 h-16 rounded-full ${selectedChild.color || 'bg-blue-500'} flex items-center justify-center text-white shadow-md mb-2 border-4 border-white`}>
              <User size={32} />
          </div>
          <h1 className="text-2xl font-bold text-yellow-900 mb-1">你好，{selectedChild.name}！</h1>
          
          <div className="inline-flex items-center bg-white px-6 py-3 rounded-full shadow-md transform translate-y-6">
            <Star className="text-yellow-500 fill-yellow-500 mr-2" size={32} />
            <span className="text-4xl font-black text-yellow-600">{currentBalance}</span>
          </div>
        </div>

        <div className="mt-14 px-4 max-w-md mx-auto">
          <h2 className="text-xl font-bold text-yellow-800 mb-4 flex items-center"><PlusCircle className="mr-2" /> 賺取金幣</h2>
          <div className="grid grid-cols-2 gap-4 mb-8">
            {tasks.map(task => (
              <button key={task.id} onClick={() => handleSubmitActivity(task.title, task.points, 'earn')} className="bg-white p-4 rounded-2xl shadow-md border-b-4 border-yellow-200 active:translate-y-1 active:border-b-0 transition flex flex-col items-center gap-2 hover:bg-yellow-50">
                <div className="text-yellow-600 bg-yellow-100 p-3 rounded-full">{ICON_MAP[task.iconKey] || <Star />}</div>
                <span className="font-bold text-gray-700">{task.title}</span>
                <span className="text-sm font-bold text-yellow-600">+{task.points}</span>
              </button>
            ))}
          </div>

          <h2 className="text-xl font-bold text-indigo-800 mb-4 flex items-center"><IceCream className="mr-2" /> 兌換禮物</h2>
          <div className="grid grid-cols-2 gap-4 mb-8">
            {rewards.map(reward => (
              <button key={reward.id} onClick={() => handleSubmitActivity(reward.title, reward.cost, 'spend')} disabled={currentBalance < reward.cost} 
                className={`p-4 rounded-2xl shadow-md border-b-4 active:translate-y-1 active:border-b-0 transition flex flex-col items-center gap-2 ${currentBalance >= reward.cost ? 'bg-white border-indigo-200 hover:bg-indigo-50' : 'bg-gray-100 border-gray-300 opacity-70 cursor-not-allowed'}`}>
                <div className={`p-3 rounded-full ${currentBalance >= reward.cost ? 'text-indigo-600 bg-indigo-100' : 'text-gray-400 bg-gray-200'}`}>{ICON_MAP[reward.iconKey] || <Star />}</div>
                <span className="font-bold text-gray-700">{reward.title}</span>
                <span className="text-sm font-bold text-indigo-600">-{reward.cost}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // VIEW: Parent Settings (Manage Items & Children)
  if (view === 'parent-settings') {
    return (
      <div className="min-h-screen bg-gray-100 font-sans pb-10">
        <div className="bg-indigo-900 text-white p-6 shadow-lg sticky top-0 z-10">
          <div className="flex items-center justify-between max-w-2xl mx-auto">
            <h1 className="text-xl font-bold flex items-center"><Settings className="mr-2"/> 系統設定</h1>
            <button onClick={() => setView('parent')} className="bg-indigo-700 px-3 py-1 rounded-lg text-sm">返回</button>
          </div>
        </div>
        
        <div className="max-w-2xl mx-auto p-4 space-y-8">
          
          {/* Manage Children */}
          <section>
             <h2 className="font-bold text-gray-700 mb-3 ml-1 flex items-center"><Baby className="mr-2"/> 小朋友檔案</h2>
             <div className="bg-white rounded-xl shadow-sm overflow-hidden p-4">
               <div className="flex flex-wrap gap-3 mb-4">
                 {children.map(child => (
                   <div key={child.id} className="flex items-center bg-gray-50 border rounded-full pl-2 pr-2 py-1">
                      <div className={`w-6 h-6 rounded-full ${child.color} mr-2`}></div>
                      <span className="font-bold text-gray-700 mr-2">{child.name}</span>
                      <button onClick={() => handleDeleteChild(child.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={16}/></button>
                   </div>
                 ))}
               </div>
               <div className="flex gap-2 border-t pt-4">
                 <input type="text" value={newChildName} onChange={e => setNewChildName(e.target.value)} placeholder="新成員名字 (例如: 弟弟)" className="flex-1 border rounded-lg px-3 py-2 text-sm"/>
                 <button onClick={handleAddChild} className="bg-green-600 text-white px-4 rounded-lg font-bold text-sm flex items-center"><PlusCircle size={16} className="mr-1"/> 新增成員</button>
               </div>
             </div>
          </section>

          {/* Manage Tasks */}
          <section>
            <h2 className="font-bold text-gray-700 mb-3 ml-1">管理「賺取任務」</h2>
            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="divide-y divide-gray-100">
                {tasks.map(task => (
                  <div key={task.id} className="p-3 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <div className="text-yellow-600 bg-yellow-50 p-2 rounded-full">{ICON_MAP[task.iconKey] || <Star size={16}/>}</div>
                      <div>
                        <p className="font-bold text-gray-800">{task.title}</p>
                        <p className="text-xs text-gray-500">+{task.points} 分</p>
                      </div>
                    </div>
                    <button onClick={() => handleDeleteConfigItem('tasks', task.id)} className="text-gray-300 hover:text-red-500 p-2"><Trash2 size={18}/></button>
                  </div>
                ))}
              </div>
              <div className="bg-gray-50 p-4 border-t border-gray-100">
                <p className="text-xs font-bold text-gray-500 mb-2 uppercase">新增任務</p>
                <div className="flex gap-2 mb-2 overflow-x-auto pb-2">
                  {Object.keys(ICON_MAP).slice(0,7).map(k => (
                    <button key={k} onClick={() => setNewItemIcon(k)} className={`p-2 rounded-lg border ${newItemIcon === k ? 'bg-yellow-100 border-yellow-400 text-yellow-700' : 'bg-white border-gray-200 text-gray-400'}`}>
                      {ICON_MAP[k]}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input type="text" value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder="任務名稱" className="flex-1 border rounded-lg px-3 py-2 text-sm"/>
                  <input type="number" value={newItemPoints} onChange={e => setNewItemPoints(e.target.value)} placeholder="分" className="w-16 border rounded-lg px-3 py-2 text-sm"/>
                  <button onClick={() => handleAddItem('tasks')} className="bg-indigo-600 text-white px-4 rounded-lg font-bold text-sm">新增</button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // VIEW: Parent Dashboard
  if (view === 'parent') {
    const pendingItems = activities.filter(a => a.status === 'pending');
    const historyItems = activities.filter(a => a.status !== 'pending');

    return (
      <div className="min-h-screen bg-gray-100 font-sans pb-10">
        <div className="bg-indigo-900 text-white p-6 shadow-lg sticky top-0 z-10">
          <div className="flex justify-between items-center max-w-2xl mx-auto">
            <h1 className="text-2xl font-bold">家長管理後台</h1>
            <div className="flex gap-2">
              <button onClick={() => setView('parent-settings')} className="bg-indigo-800 hover:bg-indigo-700 p-2 rounded-lg text-sm flex items-center">
                <Settings size={18} className="mr-1" /> 設定
              </button>
              <button onClick={() => setView('profile-select')} className="bg-indigo-700 hover:bg-indigo-600 p-2 rounded-lg text-sm flex items-center">
                <LogOut size={18} className="mr-1" /> 登出
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-2xl mx-auto p-4 space-y-6">
          
          {/* Children Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
             {children.map(child => (
               <div key={child.id} className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-indigo-500">
                  <h3 className="font-bold text-gray-500 text-sm mb-1">{child.name}</h3>
                  <p className="text-2xl font-black text-indigo-900">{getChildBalance(child.id)} <span className="text-xs text-gray-400">分</span></p>
               </div>
             ))}
             {children.length === 0 && <div className="col-span-2 text-gray-500 text-sm bg-white p-4 rounded-xl">請先至設定頁面新增小朋友檔案</div>}
          </div>

          {/* Pending */}
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 bg-orange-50 flex justify-between items-center">
              <h2 className="font-bold text-orange-800 flex items-center"><CheckCircle2 className="mr-2" size={20} /> 待審核 ({pendingItems.length})</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {pendingItems.length === 0 ? (
                <div className="p-8 text-center text-gray-400"><CheckCircle2 size={48} className="mx-auto mb-2 opacity-20" /><p>目前沒有待審核的申請</p></div>
              ) : (
                pendingItems.map(item => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-gray-800 text-white text-xs px-2 py-0.5 rounded-full">{item.childName || '未知'}</span>
                        <span className="text-gray-500 text-xs">{item.createdAt ? new Date(item.createdAt.seconds * 1000).toLocaleString('zh-TW') : '剛剛'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded text-xs font-bold ${item.type === 'earn' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'}`}>{item.type === 'earn' ? '任務' : '兌換'}</span>
                        <span className="font-bold text-gray-800 text-lg">{item.title}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`font-bold text-xl ${item.type === 'earn' ? 'text-yellow-600' : 'text-blue-600'}`}>{item.type === 'earn' ? '+' : '-'}{item.points}</span>
                      <div className="flex gap-2">
                        <button onClick={() => handleProcess(item.id, 'rejected')} className="p-2 bg-red-100 text-red-600 rounded-full hover:bg-red-200"><XCircle size={24} /></button>
                        <button onClick={() => handleProcess(item.id, 'approved')} className="p-2 bg-green-100 text-green-600 rounded-full hover:bg-green-200"><CheckCircle2 size={24} /></button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* History */}
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center bg-gray-50"><History className="mr-2 text-gray-500" size={20} /><h2 className="font-bold text-gray-700">近期歷史紀錄</h2></div>
            <div className="divide-y divide-gray-100">
               {historyItems.length === 0 ? <div className="p-4 text-center text-gray-400 text-sm">暫無歷史紀錄</div> : historyItems.slice(0, 10).map(item => (
                 <div key={item.id} className="p-3 flex justify-between items-center text-sm hover:bg-gray-50">
                   <div className="flex items-center gap-3">
                     <div className={`w-2 h-2 rounded-full ${item.status === 'approved' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                     <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded text-xs font-bold">{item.childName || '舊紀錄'}</span>
                     <span className="text-gray-700">{item.title}</span>
                   </div>
                   <div className="flex items-center gap-4">
                      <span className={`font-bold ${item.type === 'earn' ? 'text-yellow-600' : 'text-blue-600'}`}>{item.type === 'earn' ? '+' : '-'}{item.points}</span>
                      <button onClick={() => handleDelete(item.id)} className="text-gray-300 hover:text-red-500"><Trash2 size={14} /></button>
                   </div>
                 </div>
               ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  return null;
}