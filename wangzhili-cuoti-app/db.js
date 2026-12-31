/* ===== IndexedDB 本地自动保存数据库 ===== */
const DB_NAME = 'WangZhiliCuotiDB';
const DB_VERSION = 1;

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('questions')) {
        const qStore = db.createObjectStore('questions', { keyPath: 'id' });
        qStore.createIndex('subject', 'subject', { unique: false });
        qStore.createIndex('nextReviewAt', 'nextReviewAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('events')) {
        const eStore = db.createObjectStore('events', { keyPath: 'id' });
        eStore.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function txStore(storeName, mode = 'readonly') {
  const db = await openDB();
  return db.transaction(storeName, mode).objectStore(storeName);
}

export async function getAll(storeName) {
  const store = await txStore(storeName, 'readonly');
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function putItem(storeName, item) {
  const store = await txStore(storeName, 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.put(item);
    req.onsuccess = () => resolve(item);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteItem(storeName, id) {
  const store = await txStore(storeName, 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.delete(id);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function getMeta(key, fallback = null) {
  const store = await txStore('meta', 'readonly');
  return new Promise((resolve) => {
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result ? req.result.value : fallback);
    req.onerror = () => resolve(fallback);
  });
}

export async function setMeta(key, value) {
  return putItem('meta', { key, value });
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/* 生成示例卡片封面图 (Canvas SVG Data URL) */
function makeSampleCover(emoji, title, bg1, bg2, formula) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="480" height="320" rx="24" fill="url(#g)"/>
      <rect x="24" y="24" width="432" height="272" rx="18" fill="#FFFFFF" fill-opacity="0.92" stroke="#2C3545" stroke-width="4"/>
      <text x="52" y="76" font-size="38">${emoji}</text>
      <text x="108" y="72" font-size="24" font-weight="800" fill="#2C3545" font-family="Microsoft YaHei, sans-serif">${title}</text>
      <line x1="48" y1="98" x2="432" y2="98" stroke="#E6DCC8" stroke-width="3" stroke-dasharray="8 6"/>
      <text x="52" y="168" font-size="28" font-weight="700" fill="#2C3545" font-family="Microsoft YaHei, sans-serif">${formula}</text>
      <text x="52" y="238" font-size="18" fill="#637083" font-family="Microsoft YaHei, sans-serif">示例错题 · 点击右上角可拍照替换或新增</text>
    </svg>
  `.trim();
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function seedIfEmpty() {
  const initialized = await getMeta('seeded', false);
  if (initialized) return;

  const now = new Date();
  const todayStr = toDateStr(now);
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  const dayAfter = new Date(now); dayAfter.setDate(now.getDate() + 2);
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);

  const sampleQuestions = [
    {
      id: uid('q'),
      title: '分数通分计算：1/3 + 1/4 = ?',
      subject: '数学',
      ocrText: '计算题：1/3 + 1/4 = (  )。上次误写成 2/7，忘记要先找最小公倍数通分！',
      answer: '通分公分母为 12：4/12 + 3/12 = 7/12',
      note: '分子不能直接相加，要先统一分母。',
      imageData: makeSampleCover('📐', '数学 · 分数加法', '#DFF2FC', '#B9E5FB', '1/3 + 1/4 = ( ? )'),
      createdAt: yesterday.toISOString(),
      stage: 1,
      nextReviewAt: todayStr,
      reviewHistory: [{ date: yesterday.toISOString(), result: 'new' }],
      mastered: false,
      isSample: true
    },
    {
      id: uid('q'),
      title: '易错英语拼写：美丽的 / 因为',
      subject: '英语',
      ocrText: '默写单词：美丽的、因为。上次漏写了字母 u。',
      answer: 'b-e-a-u-t-i-f-u-l / b-e-c-a-u-s-e',
      note: '记忆口诀：Big Elephants Are Ugly — beau 开头！',
      imageData: makeSampleCover('🔤', '英语 · 易错单词', '#FFF3D1', '#FFE099', '美丽的 / 因为 怎么拼写？'),
      createdAt: yesterday.toISOString(),
      stage: 2,
      nextReviewAt: todayStr,
      reviewHistory: [{ date: yesterday.toISOString(), result: 'remembered' }],
      mastered: false,
      isSample: true
    },
    {
      id: uid('q'),
      title: '古诗默写：《春晓》后两句',
      subject: '语文',
      ocrText: '默写《春晓》后两句：容易把“知”写成“之”。',
      answer: '夜来风雨声，花落知多少。',
      note: '“知多少”是“知道有多少”的意思。',
      imageData: makeSampleCover('📖', '语文 · 古诗默写', '#FFE6E6', '#FFC8C8', '《春晓》：夜来……'),
      createdAt: now.toISOString(),
      stage: 1,
      nextReviewAt: toDateStr(tomorrow),
      reviewHistory: [{ date: now.toISOString(), result: 'new' }],
      mastered: false,
      isSample: true
    }
  ];

  const sampleEvents = [
    {
      id: uid('ev'),
      title: '放学后羽毛球训练',
      date: todayStr,
      startTime: '16:30',
      endTime: '18:00',
      source: '示例日历',
      description: '体育馆集合，记得带球拍和水壶。'
    },
    {
      id: uid('ev'),
      title: '数学小测验',
      date: toDateStr(dayAfter),
      startTime: '09:00',
      endTime: '10:00',
      source: '示例日历',
      description: '重点复习分数加减法与错题本。'
    }
  ];

  for (const q of sampleQuestions) await putItem('questions', q);
  for (const ev of sampleEvents) await putItem('events', ev);

  await setMeta('settings', {
    studentName: '王智立',
    reminderEnabled: true,
    reminderTime: '19:30',
    dailyGoal: 5,
    streakDays: 3,
    lastReviewDate: ''
  });
  await setMeta('seeded', true);
}
