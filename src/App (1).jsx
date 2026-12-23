import React, { useState, useEffect, useRef } from "react";
import {
  Home, CheckCircle2, Compass, BarChart3, Plus, Menu, ChevronRight, ChevronLeft,
  Flame, Zap, Star, Award, Lock, X, Check, Camera, Gauge, LogOut, Mail, KeyRound, User, Trash2, RotateCcw, AlertTriangle, Volume2, VolumeX, ChevronDown, Leaf, Droplet, Gem, Crown,
} from "lucide-react";
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer } from "recharts";

/* ============================= design tokens ============================= */
const C = {
  bg: "#0B0D12", surface: "#12151C", surfaceAlt: "#171B24",
  border: "rgba(255,255,255,0.07)", text: "#EDEEF3", sub: "#8B90A3", faint: "#545A70",
  ember: "#E8873A", emberSoft: "rgba(232,135,58,0.14)", violet: "#8B7FD9",
  green: "#4ADE9A", red: "#FF5C7A",
};
const headFont = "'Sora', system-ui, sans-serif";
const bodyFont = "'Inter', system-ui, sans-serif";
const RANKS = ["E", "D", "C", "B", "A", "S"];
const STATUS_BY_RANK = { E: "Awakened", D: "Rising", C: "Empowered", B: "Ascending", A: "Transcendent", S: "Sovereign" };
const rankColor = (r) => ({ E: "#4ADE9A", D: "#5EA8FF", C: "#B98CFF", B: "#FFC24B", A: "#FF8A5B", S: "#FF5C7A" }[r] || C.ember);
const RANK_ICON = { E: Leaf, D: Droplet, C: Gem, B: Star, A: Flame, S: Crown };
const RANK_START = { E: 0, D: 17, C: 34, B: 51, A: 68, S: 85 };
const RANK_END = { E: 16, D: 33, C: 50, B: 67, A: 84, S: 100 };
function xpToReachLevel(l) { let t = 0; for (let i = 1; i <= l; i++) t += xpForLevelN(i); return t; }
const RANK_FIXED = { E: { days: 7, xp: 2500 }, D: { days: 21, xp: 7500 }, C: { days: 25, xp: 9000 }, B: { days: 30, xp: 10000 }, A: { days: 60, xp: 20000 }, S: { days: 90, xp: 40000 } };
const TAGS = ["Physical", "Mind", "Learning", "Routine", "Social", "Detox"];
const tagColor = { Physical: "#FF8A5B", Mind: "#5EA8FF", Learning: "#FFC24B", Routine: "#4ADE9A", Social: "#FF7FB0", Detox: "#B98CFF" };

/* ============================= helpers ============================= */
function todayStr(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function daysBetween(a, b) { return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000); }
const FAIL_AFTER_MISSED_DAYS = 2;
function dungeonStatus(d, def, today = todayStr()) {
  const { days } = RANK_FIXED[def.rank];
  if (d.checkins.length >= days) return "completed";
  const last = d.checkins.length ? d.checkins[d.checkins.length - 1] : d.joinedAt;
  const missed = Math.max(0, daysBetween(last, today) - 1);
  return missed >= FAIL_AFTER_MISSED_DAYS ? "failed" : "active";
}
function addDays(dateStr, n) { const d = new Date(dateStr + "T00:00:00"); d.setDate(d.getDate() + n); return todayStr(d); }
function xpForLevelN(n) { return Math.round((500 * Math.pow(1.12, n - 1)) / 50) * 50; }
function rankForLevel(level) { const idx = Math.min(5, Math.floor(level / 17)); return RANKS[idx]; }
function totalXPEarned(state) { let t = 0; for (let l = 1; l <= state.level; l++) t += xpForLevelN(l); return t + state.xp; }
function addXp(state, amount) {
  let level = state.level, xp = state.xp + amount;
  if (xp < 0) xp = 0;
  while (xp >= xpForLevelN(level + 1)) { xp -= xpForLevelN(level + 1); level += 1; }
  return { level, xp };
}
function resizeImageFile(file, maxSize = 240, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let { width, height } = img;
        if (width > height) { if (width > maxSize) { height = Math.round(height * (maxSize / width)); width = maxSize; } }
        else { if (height > maxSize) { width = Math.round(width * (maxSize / height)); height = maxSize; } }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ============================= sound effects (Web Audio, no audio files needed) ============================= */
let bannerIntroPlayed = false;
let audioCtx = null;
let soundEnabled = true;
function setSoundEnabled(v) { soundEnabled = v; }
function getAudio() {
  try {
    if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; audioCtx = new AC(); }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch { return null; }
}
function tone(ctx, { f, at = 0, dur = 0.16, type = "sine", vol = 0.1, to }) {
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.03);
}
const SFX = {
  tap: (c) => tone(c, { f: 900, dur: 0.04, vol: 0.035 }),
  questDone: (c) => { tone(c, { f: 660, dur: 0.12, type: "triangle", vol: 0.11 }); tone(c, { f: 990, at: 0.09, dur: 0.2, type: "triangle", vol: 0.11 }); },
  questUndo: (c) => tone(c, { f: 520, to: 300, dur: 0.18, type: "triangle", vol: 0.08 }),
  dungeonCheckIn: (c) => {
    tone(c, { f: 150, to: 300, dur: 0.22, type: "sawtooth", vol: 0.05 });
    tone(c, { f: 440, at: 0.1, dur: 0.12, type: "square", vol: 0.04 });
    tone(c, { f: 659, at: 0.2, dur: 0.28, type: "triangle", vol: 0.1 });
  },
  dungeonComplete: (c) => {
    [523, 659, 784, 1047].forEach((f, i) => tone(c, { f, at: i * 0.12, dur: 0.22, type: "triangle", vol: 0.1 }));
    [1047, 1319, 1568].forEach((f) => tone(c, { f, at: 0.52, dur: 0.7, vol: 0.07 }));
    tone(c, { f: 262, at: 0.52, dur: 0.8, type: "square", vol: 0.04 });
  },
  levelUp: (c) => {
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(c, { f, at: i * 0.09, dur: 0.18, type: "triangle", vol: 0.1 }));
    [784, 1047, 1319].forEach((f) => tone(c, { f, at: 0.5, dur: 0.8, vol: 0.07 }));
  },
  achievement: (c) => {
    [1175, 1568, 1976, 2349].forEach((f, i) => tone(c, { f, at: i * 0.07, dur: 0.22, vol: 0.07 }));
    tone(c, { f: 2349, at: 0.28, dur: 0.5, vol: 0.05 });
  },
  dungeonFail: (c) => {
    [330, 262, 196].forEach((f, i) => tone(c, { f, at: i * 0.2, dur: 0.3, type: "sawtooth", vol: 0.06 }));
    tone(c, { f: 110, at: 0.6, dur: 0.6, type: "square", vol: 0.05 });
  },
  penalty: (c) => tone(c, { f: 160, to: 90, dur: 0.35, type: "square", vol: 0.07 }),
  create: (c) => { tone(c, { f: 520, to: 780, dur: 0.12, vol: 0.09 }); tone(c, { f: 1040, at: 0.1, dur: 0.15, vol: 0.06 }); },
  join: (c) => {
    tone(c, { f: 110, to: 220, dur: 0.3, type: "sawtooth", vol: 0.05 });
    tone(c, { f: 523, at: 0.18, dur: 0.2, type: "triangle", vol: 0.09 });
    tone(c, { f: 784, at: 0.28, dur: 0.3, type: "triangle", vol: 0.09 });
  },
  restart: (c) => { tone(c, { f: 220, to: 660, dur: 0.25, type: "sawtooth", vol: 0.05 }); tone(c, { f: 880, at: 0.22, dur: 0.2, type: "triangle", vol: 0.08 }); },
  delete: (c) => tone(c, { f: 420, to: 180, dur: 0.18, vol: 0.08 }),
};
function playSfx(name) {
  if (!soundEnabled) return;
  const c = getAudio();
  if (!c) return;
  try { SFX[name] && SFX[name](c); } catch {}
}

/* ============================= dungeon library (144 seeds, ported from original) ============================= */
function mk(cat, i, title, desc, rank) {
  const { days, xp } = RANK_FIXED[rank];
  return { id: `${cat}-${i}`, title, desc, rank, days, xp, category: cat };
}
const CATEGORY_SEEDS = {
  Addiction: [
    ["Quit Vaping", "Zero vapes, zero exceptions. Log every urge you resist.", "E"],
    ["No Alcohol", "Complete abstinence from alcohol, every day.", "D"],
    ["Break the Sugar Chain", "Cut added sugar completely and track cravings.", "D"],
    ["No Junk Food Binges", "No fried or packaged snacks, whole foods only.", "C"],
    ["No Pornography for 30 Days", "Complete abstinence from pornography.", "B"],
    ["Quit Smoking Raid", "Zero cigarettes, log urges as they hit.", "B"],
    ["No Gambling", "Zero betting apps, zero wagers.", "A"],
    ["No Energy Drinks", "Cut energy drinks completely.", "E"],
    ["Digital Game Addiction Detox", "No mobile or console gaming.", "C"],
    ["No Late Night Snacking", "Kitchen closed after 8 PM.", "D"],
    ["Zero Caffeine", "No coffee, tea, or caffeinated soda.", "C"],
    ["Complete Substance Reset", "Full abstinence from all listed vices.", "S"],
  ],
  Dependency: [
    ["No Sleeping Pills for 14 Days", "Natural sleep only — no sleep aids.", "D"],
    ["No Painkillers Without Prescription", "Manage discomfort without reaching for pills.", "C"],
    ["Reduce Caffeine Dependency", "Taper daily caffeine intake step by step.", "D"],
    ["No Comfort Eating", "Eat only when physically hungry.", "C"],
    ["Break Validation-Seeking Habit", "Stop checking likes and comments obsessively.", "B"],
    ["No Impulse Shopping", "Zero unplanned purchases.", "D"],
    ["Reduce Screen Dependency at Night", "No screens 1 hour before bed.", "E"],
    ["No Relying on Others for Motivation", "Self-driven action only.", "B"],
    ["Break the Procrastination Loop", "Start every planned task within 5 minutes.", "C"],
    ["No Emotional Eating", "Pause and journal before eating out of emotion.", "C"],
    ["Independence From Energy Boosters", "No caffeine, sugar, or nicotine crutches.", "D"],
    ["Full Dependency Detox", "Break every crutch habit at once.", "A"],
  ],
  "Digital Detox": [
    ["Delete Social Media for 14 Days", "Remove all social media apps from your phone.", "D"],
    ["Screen Time Purge", "Cap total screen time and log it honestly.", "C"],
    ["No Short-Form Video", "No Reels, Shorts, or TikTok scrolling.", "D"],
    ["Phone-Free Mornings", "No phone for the first hour after waking.", "E"],
    ["No Scrolling Before Bed", "Phone stays outside the bedroom.", "E"],
    ["Digital Sunday", "One full day completely offline each week.", "D"],
    ["No Binge Watching", "Max one episode a day, no more.", "C"],
    ["Notification Silence", "All non-essential notifications off.", "E"],
    ["One Hour Screen Limit", "Total recreational screen time under 60 minutes.", "C"],
    ["No Phone in Bedroom", "Charge your phone outside the bedroom every night.", "D"],
    ["Full Digital Fast Weekend", "Zero screens every weekend this month.", "B"],
    ["30-Day Digital Reset", "A full month of disciplined, minimal screen use.", "A"],
  ],
  Emotional: [
    ["Daily Gratitude Practice", "Write down three things you're grateful for.", "E"],
    ["No Negative Self-Talk", "Catch and reframe every self-critical thought.", "D"],
    ["Journal Every Night", "Reflect on the day in writing before bed.", "E"],
    ["Anger Response Reset", "Pause 10 seconds before reacting when angry.", "C"],
    ["No Comparing Yourself to Others", "Catch comparison spirals and redirect.", "D"],
    ["Practice Radical Honesty", "Say the true thing, kindly, every time.", "C"],
    ["Forgive One Grudge", "Actively work through releasing one resentment.", "E"],
    ["No Complaining Challenge", "Replace complaints with a constructive action.", "C"],
    ["Emotional Regulation Training", "Name and sit with emotions before acting.", "B"],
    ["Build Unshakable Calm", "Practice composure under daily stress triggers.", "A"],
    ["Confront One Fear", "Do the thing you've been avoiding out of fear.", "B"],
    ["Master Your Emotions", "A full arc of emotional mastery training.", "S"],
  ],
  Extreme: [
    ["No Comfort Zone for 30 Days", "Do one uncomfortable thing every single day.", "S"],
    ["Cold Shower Every Day", "End every shower with cold water.", "D"],
    ["Ice Bath Challenge", "Regular cold exposure sessions.", "B"],
    ["5AM Wake Up Streak", "Out of bed at 5 AM, no snoozing.", "B"],
    ["No Excuses Month", "Execute the plan regardless of mood.", "A"],
    ["Silent Retreat Day", "One full day of intentional silence.", "C"],
    ["Extreme Fasting Discipline", "Structured extended fasting windows.", "A"],
    ["Distance Streak", "Cover serious distance on foot this month.", "S"],
    ["No Comfort Food Ever", "Zero indulgence foods, full discipline.", "B"],
    ["Sleep on the Floor", "Minimalist sleep setup to build toughness.", "C"],
    ["Push Past Every Limit", "Daily discomfort training, no plateaus.", "S"],
    ["75-Style Hard Challenge", "A full structured hard-mode month.", "S"],
  ],
  Finance: [
    ["No Impulse Purchases", "Every purchase must wait 24 hours.", "D"],
    ["Track Every Expense", "Log every rupee spent, no exceptions.", "E"],
    ["Save Daily", "Set aside a fixed amount every day.", "E"],
    ["No Eating Out", "Home-cooked meals only.", "C"],
    ["Build Emergency Fund", "Consistent contributions to a safety net.", "B"],
    ["Zero-Based Budgeting", "Every rupee assigned a job each month.", "C"],
    ["Cancel Unused Subscriptions", "Audit and cut what you don't use.", "D"],
    ["Investing Streak", "Consistent small investments, tracked daily.", "C"],
    ["Debt Free Sprint", "Aggressive, tracked debt paydown.", "A"],
    ["No Online Shopping", "Zero e-commerce purchases.", "D"],
    ["Side Income Hustle", "Daily action toward a second income stream.", "B"],
    ["Financial Freedom Sprint", "A full disciplined money-mastery arc.", "S"],
  ],
  Learning: [
    ["Read 10 Pages Daily", "Consistent daily reading, no skipping.", "E"],
    ["Learn a New Skill", "Deliberate daily practice on one new skill.", "C"],
    ["Language Streak", "Daily practice on a new language.", "E"],
    ["Finish an Online Course", "Steady daily progress to completion.", "B"],
    ["No Skipping Study Sessions", "Show up for every planned session.", "D"],
    ["Learn to Code", "Daily coding practice, real projects.", "B"],
    ["Memorize Something New Daily", "One new fact, word, or concept a day.", "D"],
    ["Deep Read One Book", "Slow, focused reading with notes.", "C"],
    ["Master Language Basics", "A full arc toward conversational basics.", "A"],
    ["Teach What You Learn", "Explain each day's learning to someone.", "C"],
    ["Complete a Certification", "Daily study toward a real credential.", "A"],
    ["Knowledge Mastery Sprint", "An intense full arc of study discipline.", "S"],
  ],
  Physical: [
    ["Sunrise Workout Streak", "Move your body for 20 minutes before 9 AM.", "E"],
    ["Daily Steps Goal", "Hit a consistent daily step target.", "E"],
    ["No Skipping Leg Day", "Full lower body training, no shortcuts.", "C"],
    ["Push-Up Progression", "Daily push-ups, building volume over time.", "D"],
    ["Run Every Day", "A daily run, distance doesn't matter — consistency does.", "C"],
    ["Yoga Every Morning", "Daily mobility and yoga practice.", "D"],
    ["Strength Training Streak", "Structured daily strength sessions.", "B"],
    ["No Sedentary Days", "Move meaningfully every single day.", "D"],
    ["Flexibility Challenge", "Daily stretching and mobility work.", "C"],
    ["Marathon Prep", "Progressive training toward race distance.", "A"],
    ["Body Transformation Sprint", "Full training and nutrition discipline.", "A"],
    ["Peak Physical Condition", "An elite full arc of physical training.", "S"],
  ],
  Mind: [
    ["Meditate for 21 Days", "Meditate for at least 10 minutes every day.", "D"],
    ["Deep Work Dungeon", "One uninterrupted 90-minute focus block a day.", "C"],
    ["No Multitasking", "Single-task everything, every day.", "D"],
    ["Focus Block Streak", "Daily distraction-free work sessions.", "C"],
    ["Mindfulness Practice", "Short daily mindfulness check-ins.", "E"],
    ["Brain Training Games", "Daily cognitive exercises.", "E"],
    ["No Distractions Challenge", "Phone away during all deep work.", "B"],
    ["Mental Clarity Sprint", "Daily practices to reduce mental clutter.", "C"],
    ["Visualization Practice", "Daily goal visualization sessions.", "D"],
    ["Master Your Attention", "A full arc of attention training.", "A"],
    ["Cognitive Overload Reset", "Systematic reduction of daily mental load.", "B"],
    ["Unbreakable Focus", "An elite full arc of focus mastery.", "S"],
  ],
  Routine: [
    ["Consistent Wake Time", "Wake up at the same time, every day.", "E"],
    ["Morning Routine Streak", "Complete your full morning routine daily.", "D"],
    ["Evening Wind-Down Ritual", "A consistent, screen-free wind-down.", "E"],
    ["No Skipping Routine", "Zero missed routine days.", "C"],
    ["Weekly Planning Streak", "Plan the week ahead, every week.", "D"],
    ["Consistent Bedtime", "Lights out at the same time nightly.", "D"],
    ["Meal Prep Sunday", "Prep meals for the week, every week.", "C"],
    ["Time Blocking Streak", "Plan your day in blocks, every day.", "B"],
    ["No Wasted Mornings", "Purposeful first hour, every day.", "C"],
    ["Perfect Routine Streak", "Flawless routine execution, long streak.", "A"],
    ["Discipline Over Motivation", "Show up regardless of how you feel.", "B"],
    ["Iron Routine Challenge", "An unbreakable full arc of routine.", "S"],
  ],
  Social: [
    ["Compliment Someone Daily", "Genuinely uplift one person each day.", "E"],
    ["Call a Friend Weekly", "Stay connected with real conversations.", "E"],
    ["No Gossiping", "Keep conversations constructive, not critical.", "D"],
    ["Reach Out to Old Friends", "Reconnect with someone from the past.", "C"],
    ["Practice Active Listening", "Fully listen without planning your reply.", "D"],
    ["No Cancelling Plans", "Show up for every commitment made.", "C"],
    ["Build One New Connection", "Meet someone new, deliberately.", "B"],
    ["No Isolating Yourself", "One real social interaction daily.", "C"],
    ["Improve Public Speaking", "Daily practice speaking in front of others.", "B"],
    ["Deepen Family Bonds", "Quality time with family, daily.", "D"],
    ["Network Building Sprint", "Deliberate daily outreach and follow-up.", "A"],
    ["Social Mastery Challenge", "A full arc of social confidence building.", "S"],
  ],
  Spiritual: [
    ["Daily Prayer or Reflection", "A quiet moment of reflection each day.", "E"],
    ["Gratitude Journaling", "Write down what you're thankful for.", "E"],
    ["Weekly Silence Hour", "One hour of intentional silence weekly.", "D"],
    ["Study Sacred Texts", "Daily reading and reflection.", "C"],
    ["Acts of Kindness Daily", "One deliberate kind act every day.", "D"],
    ["Digital Silence for Reflection", "A screen-free hour for reflection daily.", "C"],
    ["Meditative Walk Daily", "A slow, present walk each day.", "D"],
    ["Serve Others Weekly", "Volunteer or help someone every week.", "B"],
    ["Fast for Clarity", "Structured fasting for mental clarity.", "B"],
    ["Deepen Spiritual Practice", "Consistent daily practice, deepened weekly.", "A"],
    ["Inner Peace Sprint", "A full arc of calm-building practice.", "A"],
    ["Spiritual Awakening Journey", "An elite full arc of inner work.", "S"],
  ],
};
const DUNGEON_LIBRARY = Object.entries(CATEGORY_SEEDS).flatMap(([cat, items]) => items.map(([title, desc, rank], i) => mk(cat, i, title, desc, rank)));
const CATEGORIES = ["All", ...Object.keys(CATEGORY_SEEDS)];
const CATEGORY_MOOD = {
  Physical: "#FF5C7A", Mind: "#5EA8FF", Learning: "#FFC24B", Routine: "#4ADE9A",
  Social: "#FF7FB0", Extreme: "#FF8A5B", Finance: "#2DD4BF", Spiritual: "#B98CFF",
  Addiction: "#E14545", Dependency: "#9D7FE8", "Digital Detox": "#22D3EE", Emotional: "#FB7185",
};
const DUNGEON_TO_ARCHETYPE = { Physical: "Physical", Mind: "Mind", Learning: "Learning", Routine: "Routine", Social: "Social", Addiction: "Detox", Dependency: "Detox", "Digital Detox": "Detox", Emotional: "Mind", Extreme: "Physical", Finance: "Routine", Spiritual: "Mind" };
const BENEFITS_BY_CAT = {
  Addiction: ["Reduces cravings", "Restores dopamine balance", "Builds self-control", "Improves sleep quality"],
  Dependency: ["Builds independence", "Strengthens willpower", "Reduces reliance on crutches", "Increases self-trust"],
  "Digital Detox": ["Reduces anxiety", "Improves focus", "Restores attention span", "Improves sleep"],
  Emotional: ["Improves emotional control", "Reduces reactivity", "Builds resilience", "Strengthens relationships"],
  Extreme: ["Builds mental toughness", "Increases discipline", "Expands comfort zone", "Sharpens willpower"],
  Finance: ["Builds financial security", "Reduces money stress", "Increases savings", "Builds long-term wealth"],
  Learning: ["Expands knowledge", "Builds new skills", "Sharpens memory", "Increases confidence"],
  Physical: ["Builds strength", "Improves energy", "Boosts mood", "Improves long-term health"],
  Mind: ["Reduces anxiety", "Improves focus", "Builds emotional control", "Rewires stress response"],
  Routine: ["Builds consistency", "Reduces decision fatigue", "Increases productivity", "Creates stability"],
  Social: ["Deepens relationships", "Builds confidence", "Reduces loneliness", "Improves communication"],
  Spiritual: ["Builds inner peace", "Increases gratitude", "Deepens self-awareness", "Reduces stress"],
};

/* ============================= achievements (119, ported from original) ============================= */
const NAMED_LEVELS = { 5: "Novice", 10: "Rising Star", 20: "Ambitious", 30: "Champion", 50: "Elite Hunter", 75: "Master Hunter", 100: "Living Legend" };
function buildAchievements(state) {
  const list = [];
  for (let n = 1; n <= 100; n++) list.push({ id: "lvl-" + n, cat: "Level", title: NAMED_LEVELS[n] || `Level ${n}`, sub: `Reach Level ${n}`, xp: xpForLevelN(n), unlocked: state.level >= n });
  [[3, "Regular", 50], [7, "Week Regular", 100], [14, "Fortnight Focus", 250], [30, "Unstoppable", 500], [100, "Iron Will", 2000]]
    .forEach(([n, name, xp]) => list.push({ id: "streak-" + n, cat: "Streak", title: name, sub: `Be active for ${n} days`, xp, unlocked: state.bestStreak >= n }));
  const xpMiles = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 5000000];
  const xpNames = ["First Fortune", "XP Hoarder", "Grinder", "Relentless", "Overachiever", "XP Titan", "Colossus", "Ascendant", "Mythical", "Godlike"];
  const total = totalXPEarned(state);
  xpMiles.forEach((n, i) => list.push({ id: "xp-" + n, cat: "XP", title: xpNames[i], sub: `Earn ${n.toLocaleString()} total XP`, xp: Math.round(n * 0.02), unlocked: total >= n }));
  [[1, "First Blood"], [10, "Getting Started"], [50, "Veteran"], [100, "Unstoppable Machine"]]
    .forEach(([n, name]) => list.push({ id: "act-" + n, cat: "Activity", title: name, sub: `Complete ${n} tasks`, xp: n * 10, unlocked: state.completedCount >= n }));
  return list;
}
const ACH_CATS = ["All", "Level", "Streak", "XP", "Activity"];

/* ============================= default state ============================= */
const DEFAULT_STATE = {
  registered: false, email: "", soundOn: true, failNotified: [],
  name: "Orvix", photo: null, level: 0, xp: 0, currentStreak: 0, bestStreak: 0, lastActiveDate: null,
  completedCount: 0, quests: [], myDungeons: [], customDungeonDefs: [],
  archetypeCounts: { Physical: 0, Mind: 0, Learning: 0, Routine: 0, Social: 0, Detox: 0 },
  activity: {}, questActivity: {}, lastPenaltyCheckDate: null,
};

/* ============================= toasts ============================= */
let toastId = 0;
let emitToast = () => {};
function ToastLayer() {
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    emitToast = (t) => { const id = ++toastId; setToasts((c) => [...c, { ...t, id }]); setTimeout(() => setToasts((c) => c.filter((x) => x.id !== id)), 2400); };
  }, []);
  return (
    <div style={{ position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 420, padding: "0 16px", zIndex: 100, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none" }}>
      {toasts.map((t) => (
        <div key={t.id} style={{ background: C.surface, border: `1px solid ${t.kind === "milestone" ? C.ember : t.kind === "penalty" ? C.red : C.border}`, borderRadius: 14, padding: "10px 14px", display: "flex", alignItems: "center", gap: 8, boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }}>
          {t.kind === "milestone" ? <Award size={16} color={C.ember} /> : <Zap size={16} color={t.kind === "penalty" ? C.red : C.green} />}
          <span style={{ fontFamily: bodyFont, fontWeight: 600, fontSize: 13, color: C.text }}>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

/* ============================= signature element ============================= */
function AuraRing({ level, xp, xpNeeded, rank, size = 168 }) {
  const stroke = 8, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  const pct = Math.min(1, xp / xpNeeded);
  const color = rankColor(rank);
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <div className="auraGlow" style={{ position: "absolute", inset: -14, borderRadius: "50%", background: `radial-gradient(circle, ${color}33 0%, transparent 70%)` }} />
      <svg width={size} height={size} style={{ position: "relative", transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={C.surfaceAlt} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)} style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(.4,0,.2,1)" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 42, color: C.text, lineHeight: 1 }}>{level}</div>
        <div style={{ fontFamily: bodyFont, fontSize: 11, color: C.sub, marginTop: 4, letterSpacing: 0.5 }}>LEVEL</div>
      </div>
    </div>
  );
}

/* ============================= shared bits ============================= */
function Pill({ children, color }) { return <span style={{ display: "inline-flex", alignItems: "center", fontFamily: bodyFont, fontWeight: 600, fontSize: 11, color, background: `${color}1F`, padding: "4px 10px", borderRadius: 20 }}>{children}</span>; }
function Card({ children, style, onClick }) { return <div onClick={onClick} style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 20, padding: 18, ...style }}>{children}</div>; }
function Sheet({ title, onClose, onBack, hideHeader, children }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 90, display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, maxHeight: "88vh", overflowY: "auto", background: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, border: `1px solid ${C.border}`, padding: 20 }}>
        {!hideHeader && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {onBack && <button onClick={onBack} style={{ background: C.surface, border: "none", borderRadius: 10, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><ChevronLeft size={17} color={C.sub} /></button>}
            <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 18, color: C.text }}>{title}</div>
          </div>
          <button onClick={onClose} style={{ background: C.surface, border: "none", borderRadius: 10, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={16} color={C.sub} /></button>
        </div>
        )}
        {children}
      </div>
    </div>
  );
}
function Input(props) { return <input {...props} style={{ width: "100%", boxSizing: "border-box", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px", fontFamily: bodyFont, fontSize: 14, color: C.text, marginBottom: 12 }} />; }

/* ============================= Rank banner + rank list ============================= */
function RankBanner({ rank, width = 60, className, style }) {
  const color = rankColor(rank);
  const Icon = RANK_ICON[rank];
  const h = width * 1.47;
  const body = "M1.5 9 H98.5 V121 L50 145.5 L1.5 121 Z";
  return (
    <div className={className} style={{ position: "relative", width, height: h, flexShrink: 0, filter: `drop-shadow(0 ${width * 0.04}px ${width * 0.2}px ${color}59)`, ...style }}>
      <svg viewBox="0 0 100 147" width={width} height={h} style={{ display: "block", overflow: "visible" }}>
        <defs>
          <linearGradient id="rb-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F3D98B" /><stop offset="1" stopColor="#B98B3C" /></linearGradient>
          <linearGradient id="rb-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.3" /></linearGradient>
        </defs>
        <path d={body} fill={color} stroke="url(#rb-gold)" strokeWidth="2.6" strokeLinejoin="round" />
        <path d={body} fill="url(#rb-shade)" />
        <path d="M9 113 V19 H91 V113" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="1.6" />
        <polygon points="50,118 60,128 50,138 40,128" fill="#F8E7B9" stroke="#C9A24A" strokeWidth="1.4" />
        <polygon points="0,6.5 13,0 13,13" fill="url(#rb-gold)" />
        <polygon points="100,6.5 87,0 87,13" fill="url(#rb-gold)" />
        <rect x="12" y="0" width="76" height="13" rx="4" fill="url(#rb-gold)" />
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: h * 0.416 - width * 0.195, display: "flex", justifyContent: "center" }}>
        <Icon size={width * 0.39} color="#0B0D12" strokeWidth={2.2} style={{ opacity: 0.85 }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: h * 0.632 - width * 0.1, textAlign: "center", fontFamily: headFont, fontWeight: 800, fontSize: width * 0.2, lineHeight: 1, color: "#0B0D12", opacity: 0.85 }}>{rank}</div>
    </div>
  );
}
function RankListSheet({ state, onClose }) {
  const cur = rankForLevel(state.level);
  return (
    <Sheet hideHeader onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
        {RANKS.map((r) => {
          const color = rankColor(r);
          const isCur = r === cur;
          const Icon = RANK_ICON[r];
          const unlocked = state.level >= RANK_START[r];
          const range = r === "S" ? `Level ${RANK_START[r]}+` : `Level ${RANK_START[r]}–${RANK_END[r]}`;
          const tail = r === "E" ? "Start" : unlocked ? "Unlocked" : `${xpToReachLevel(RANK_START[r]).toLocaleString()} XP to unlock`;
          return (
            <div key={r} style={{ display: "flex", alignItems: "center", gap: 22, padding: "20px 16px 20px 22px", borderRadius: 24, border: `1.5px solid ${isCur ? color : C.border}`, background: isCur ? `${color}14` : C.surface }}>
              <RankBanner rank={r} width={33} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontFamily: headFont, fontWeight: 800, fontSize: 17, color: C.text }}>{r}-Rank</span>
                  {isCur && <Pill color={color}>Current</Pill>}
                </div>
                <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 14, color, marginTop: 1 }}>{STATUS_BY_RANK[r]}</div>
                <div style={{ fontFamily: bodyFont, fontSize: 11.5, color: C.sub, marginTop: 2 }}>{range} · {tail}</div>
              </div>
              <Icon size={18} color={color} style={{ flexShrink: 0 }} />
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

/* ============================= Auth (Login / Sign up) ============================= */
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const canSubmit = mode === "login" ? email.trim() && password : username.trim() && email.trim() && password && password === confirm;
  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column", alignItems: "center", padding: "60px 24px 40px" }}>
      <div className="auraGlow" style={{ width: 74, height: 74, borderRadius: 22, background: `linear-gradient(135deg, ${C.ember}, #C96A22)`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14, boxShadow: `0 10px 30px ${C.emberSoft}` }}>
        <span style={{ fontFamily: headFont, fontWeight: 800, fontSize: 30, color: C.bg }}>H</span>
      </div>
      <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 22, color: C.text, marginBottom: 4 }}>Hunter</div>
      <div style={{ fontFamily: bodyFont, fontSize: 13, color: C.sub, marginBottom: 30 }}>Level up your real life.</div>

      <div style={{ width: "100%", maxWidth: 360 }}>
        <div style={{ display: "flex", background: C.surface, borderRadius: 14, padding: 4, marginBottom: 22, border: `1px solid ${C.border}` }}>
          {["login", "signup"].map((m) => (
            <button key={m} onClick={() => setMode(m)} style={{ flex: 1, padding: "10px 0", borderRadius: 10, border: "none", cursor: "pointer", background: mode === m ? C.emberSoft : "transparent", color: mode === m ? C.ember : C.sub, fontFamily: headFont, fontWeight: 700, fontSize: 13.5 }}>{m === "login" ? "Login" : "Sign up"}</button>
          ))}
        </div>

        {mode === "signup" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px", marginBottom: 12 }}>
            <User size={16} color={C.faint} />
            <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontFamily: bodyFont, fontSize: 14, color: C.text }} />
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px", marginBottom: 12 }}>
          <Mail size={16} color={C.faint} />
          <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontFamily: bodyFont, fontSize: 14, color: C.text }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px", marginBottom: 12 }}>
          <KeyRound size={16} color={C.faint} />
          <input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontFamily: bodyFont, fontSize: 14, color: C.text }} />
        </div>
        {mode === "signup" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px", marginBottom: 12 }}>
            <KeyRound size={16} color={C.faint} />
            <input placeholder="Confirm password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontFamily: bodyFont, fontSize: 14, color: C.text }} />
          </div>
        )}

        <button disabled={!canSubmit} onClick={() => onAuth({ name: mode === "signup" ? username.trim() : undefined, email: email.trim() })} style={{ width: "100%", padding: "14px 0", border: "none", borderRadius: 16, marginTop: 10, cursor: canSubmit ? "pointer" : "default", background: canSubmit ? C.ember : C.surfaceAlt, color: canSubmit ? C.bg : C.faint, fontFamily: headFont, fontWeight: 700, fontSize: 14.5 }}>{mode === "login" ? "Login" : "Sign up"}</button>
      </div>
    </div>
  );
}

/* ============================= Home ============================= */
function HomeScreen({ state, completeQuest, onAvatar, onDeleteQuest, onRanks }) {
  const rank = rankForLevel(state.level);
  const intro = useRef(!bannerIntroPlayed).current;
  useEffect(() => { bannerIntroPlayed = true; }, []);
  const status = STATUS_BY_RANK[rank];
  const xpNeeded = xpForLevelN(state.level + 1);
  const today = todayStr();
  const doneToday = state.quests.filter((q) => q.lastCompletedDate === today).length;
  const xpToday = Object.entries(state.activity).length ? (state.quests.filter((q) => q.lastCompletedDate === today).reduce((a, q) => a + q.xp, 0)) : 0;
  return (
    <div style={{ padding: "22px 18px 110px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={onAvatar} style={{ width: 46, height: 46, borderRadius: 14, border: `1px solid ${C.border}`, background: state.photo ? `url(${state.photo})` : C.surfaceAlt, backgroundSize: "cover", backgroundPosition: "center", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
            {!state.photo && <Camera size={17} color={C.faint} />}
          </button>
          <div>
            <div style={{ fontFamily: bodyFont, fontSize: 14, color: C.sub }}>Welcome back, Hunter</div>
            <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 26, color: C.text }}>{state.name}</div>
          </div>
        </div>
        <button style={{ width: 42, height: 42, borderRadius: 14, background: C.surface, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Menu size={18} color={C.sub} /></button>
      </div>

      <Card style={{ position: "relative", marginBottom: 16 }}>
        <button onClick={onRanks} aria-label="View hunter ranks" style={{ position: "absolute", top: -5, right: 14, background: "transparent", border: "none", padding: 0, cursor: "pointer", zIndex: 2 }}>
          <RankBanner rank={rank} width={53} className={intro ? "bannerEnter" : undefined} />
        </button>
        <AuraRing level={state.level} xp={state.xp} xpNeeded={xpNeeded} rank={rank} size={168} />
        <div style={{ height: 10, background: C.surfaceAlt, border: `1px solid ${C.border}`, borderRadius: 6, overflow: "hidden", marginTop: 18 }}>
          <div style={{ height: "100%", width: `${Math.min(100, (state.xp / xpNeeded) * 100)}%`, background: rankColor(rank), borderRadius: 6, transition: "width 0.8s" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }}>
          <span style={{ fontFamily: bodyFont, fontSize: 12, letterSpacing: 0.4, color: C.sub }}>XP TO NEXT LEVEL</span>
          <span style={{ fontFamily: bodyFont, fontSize: 13 }}><b style={{ color: rankColor(rank), fontWeight: 700 }}>{state.xp}</b><span style={{ color: C.text, fontWeight: 500 }}>/{xpNeeded}</span></span>
        </div>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 16 }}>
        {[{ icon: Zap, label: "XP Today", value: `+${xpToday}`, color: C.ember }, { icon: Flame, label: "Streak", value: `${state.currentStreak}d`, color: "#FF8A5B" }, { icon: Star, label: "Best Streak", value: `${state.bestStreak}d`, color: C.violet }].map((s, i) => (
          <Card key={i} style={{ padding: 14, textAlign: "center" }}>
            <s.icon size={18} color={s.color} style={{ marginBottom: 6 }} />
            <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 17, color: C.text }}>{s.value}</div>
            <div style={{ fontFamily: bodyFont, fontSize: 11, color: C.sub, marginTop: 2 }}>{s.label}</div>
          </Card>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 17, color: C.text }}>Today's Quests</div>
        <div style={{ fontFamily: bodyFont, fontSize: 12.5, color: C.sub }}>{doneToday}/{state.quests.length}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {state.quests.length === 0 && <div style={{ textAlign: "center", color: C.faint, fontFamily: bodyFont, fontSize: 13.5, padding: 26 }}>No quests yet. Tap + to create one.</div>}
        {state.quests.map((q) => {
          const done = q.lastCompletedDate === today;
          return (
            <div key={q.id} onClick={() => completeQuest(q.id)} style={{ display: "flex", alignItems: "center", gap: 12, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, padding: "12px 14px", cursor: "pointer" }}>
              <div style={{ width: 26, height: 26, borderRadius: 8, border: `2px solid ${done ? C.green : C.faint}`, background: done ? C.green : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{done && <Check size={16} color={C.bg} strokeWidth={3} />}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: bodyFont, fontWeight: 600, fontSize: 15, color: done ? C.sub : C.text, textDecoration: done ? "line-through" : "none" }}>{q.title}</div>
                <div style={{ marginTop: 3 }}><Pill color={tagColor[q.tag]}>{q.tag}</Pill></div>
              </div>
              <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 13, color: C.ember }}>+{q.xp}</div>
              <button aria-label="Delete quest" onClick={(e) => { e.stopPropagation(); onDeleteQuest(q); }} style={{ background: "transparent", border: "none", padding: 6, marginRight: -6, cursor: "pointer", display: "flex" }}><Trash2 size={16} color={C.faint} /></button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================= Quests ============================= */
function QuestsScreen({ state, completeQuest, onDeleteQuest }) {
  const [tab, setTab] = useState("active");
  const today = todayStr();
  const list = state.quests.filter((q) => (tab === "active" ? q.lastCompletedDate !== today : q.lastCompletedDate === today));
  return (
    <div style={{ padding: "22px 18px 110px" }}>
      <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 22, color: C.text, marginBottom: 16 }}>Quests</div>
      <div style={{ display: "flex", background: C.surface, borderRadius: 14, padding: 4, marginBottom: 18, border: `1px solid ${C.border}` }}>
        {["active", "done"].map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: "9px 0", borderRadius: 10, border: "none", cursor: "pointer", background: tab === t ? C.emberSoft : "transparent", color: tab === t ? C.ember : C.sub, fontFamily: bodyFont, fontWeight: 700, fontSize: 13, textTransform: "capitalize" }}>{t}</button>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {list.map((q) => {
          const done = q.lastCompletedDate === today;
          return (
            <Card key={q.id} onClick={() => completeQuest(q.id)} style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
              <div style={{ width: 24, height: 24, borderRadius: 8, border: `2px solid ${done ? C.green : C.faint}`, background: done ? C.green : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{done && <Check size={15} color={C.bg} strokeWidth={3} />}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: bodyFont, fontWeight: 600, fontSize: 14.5, color: C.text }}>{q.title}</div>
                <div style={{ marginTop: 4 }}><Pill color={tagColor[q.tag]}>{q.tag}</Pill></div>
              </div>
              <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 13, color: C.ember }}>+{q.xp}</div>
              <button aria-label="Delete quest" onClick={(e) => { e.stopPropagation(); onDeleteQuest(q); }} style={{ background: "transparent", border: "none", padding: 6, marginRight: -6, cursor: "pointer", display: "flex" }}><Trash2 size={17} color={C.faint} /></button>
            </Card>
          );
        })}
        {list.length === 0 && <div style={{ textAlign: "center", color: C.faint, fontFamily: bodyFont, fontSize: 13.5, padding: 30 }}>Nothing here yet.</div>}
      </div>
    </div>
  );
}

/* ============================= Dungeons ============================= */
function DungeonPreview({ def, onClose, onJoin, joined }) {
  const color = rankColor(def.rank);
  const { days, xp } = RANK_FIXED[def.rank];
  const benefits = BENEFITS_BY_CAT[def.category] || [];
  return (
    <Sheet title={def.title} onClose={onClose}>
      <Pill color={color}>{def.rank}-RANK · {def.category}</Pill>
      <div style={{ fontFamily: bodyFont, fontSize: 13.5, color: C.sub, margin: "12px 0 16px", lineHeight: 1.5 }}>{def.desc}</div>
      <Card style={{ marginBottom: 18 }}>
        <div style={{ fontFamily: bodyFont, fontSize: 11, color: C.sub, fontWeight: 700, letterSpacing: 0.5, marginBottom: 4 }}>QUEST REWARD</div>
        <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 22, color: C.ember }}>+{xp} XP</div>
        <div style={{ fontFamily: bodyFont, fontSize: 12, color: C.sub, marginTop: 2 }}>over {days} days</div>
      </Card>
      <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 14.5, color: C.text, marginBottom: 10 }}>Benefits</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 22 }}>
        {benefits.map((b) => (
          <div key={b} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 20, height: 20, borderRadius: 6, background: `${C.green}22`, display: "flex", alignItems: "center", justifyContent: "center" }}><Check size={12} color={C.green} strokeWidth={3} /></div>
            <div style={{ fontFamily: bodyFont, fontSize: 13.5, color: C.sub }}>{b}</div>
          </div>
        ))}
      </div>
      <button disabled={joined} onClick={onJoin} style={{ width: "100%", padding: "14px 0", border: "none", borderRadius: 16, cursor: joined ? "default" : "pointer", background: joined ? C.surfaceAlt : color, color: joined ? C.sub : C.bg, fontFamily: headFont, fontWeight: 700, fontSize: 14.5 }}>{joined ? "Already Joined" : "Join Dungeon"}</button>
    </Sheet>
  );
}
function DungeonDetail({ dungeon, def, status, onClose, onCheckIn, onRestart }) {
  const color = rankColor(def.rank);
  const { days, xp } = RANK_FIXED[def.rank];
  const pct = Math.round((dungeon.checkins.length / days) * 100);
  const today = todayStr();
  const doneToday = dungeon.checkins.includes(today);
  return (
    <Sheet title={def.title} onClose={onClose}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Pill color={color}>{def.rank}-RANK · {def.category}</Pill>
        {status === "failed" && <Pill color={C.red}>FAILED</Pill>}
        {status === "completed" && <Pill color={C.green}>COMPLETED</Pill>}
      </div>
      {status === "failed" && (
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: `${C.red}14`, border: `1px solid ${C.red}44`, borderRadius: 14, padding: 12, marginTop: 14 }}>
          <AlertTriangle size={17} color={C.red} style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontFamily: bodyFont, fontSize: 12.5, color: C.sub, lineHeight: 1.5 }}>Tumne lagatar {FAIL_AFTER_MISSED_DAYS} din check-in miss kiya, isliye ye dungeon fail ho gaya. Restart karke phir se shuru karo.</div>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", margin: "18px 0 20px" }}>
        <div style={{ position: "relative", width: 140, height: 140 }}>
          <svg width={140} height={140} style={{ transform: "rotate(-90deg)" }}>
            <circle cx={70} cy={70} r={62} stroke={C.surfaceAlt} strokeWidth={8} fill="none" />
            <circle cx={70} cy={70} r={62} stroke={status === "failed" ? C.red : color} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={2 * Math.PI * 62} strokeDashoffset={2 * Math.PI * 62 * (1 - pct / 100)} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 26, color: C.text }}>{pct}%</div>
            <div style={{ fontFamily: bodyFont, fontSize: 11, color: C.sub }}>complete</div>
          </div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <Card style={{ flex: 1, textAlign: "center", padding: 12 }}><div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 16, color: C.text }}>{dungeon.checkins.length}/{days}</div><div style={{ fontFamily: bodyFont, fontSize: 11, color: C.sub }}>Progress</div></Card>
        <Card style={{ flex: 1, textAlign: "center", padding: 12 }}><div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 16, color: C.text }}>{dungeon.streak} 🔥</div><div style={{ fontFamily: bodyFont, fontSize: 11, color: C.sub }}>Streak</div></Card>
      </div>
      {status === "failed" ? (
        <button onClick={() => onRestart(dungeon.dungeonId)} style={{ width: "100%", padding: "14px 0", border: "none", borderRadius: 16, cursor: "pointer", background: C.red, color: C.bg, fontFamily: headFont, fontWeight: 700, fontSize: 14.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}><RotateCcw size={16} />Restart Dungeon</button>
      ) : status === "completed" ? (
        <button disabled style={{ width: "100%", padding: "14px 0", border: "none", borderRadius: 16, background: C.surfaceAlt, color: C.green, fontFamily: headFont, fontWeight: 700, fontSize: 14.5 }}>Dungeon Cleared</button>
      ) : (
        <button onClick={() => onCheckIn(dungeon.dungeonId)} disabled={doneToday} style={{ width: "100%", padding: "14px 0", border: "none", borderRadius: 16, cursor: doneToday ? "default" : "pointer", background: doneToday ? C.surfaceAlt : color, color: doneToday ? C.sub : C.bg, fontFamily: headFont, fontWeight: 700, fontSize: 14.5 }}>{doneToday ? "Checked in for today" : `Check In · +${Math.round(xp / days)} XP`}</button>
      )}
    </Sheet>
  );
}
function CreateDungeonForm({ onClose, onCreate }) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [category, setCategory] = useState("Physical");
  const [rank, setRank] = useState("D");
  const catColor = CATEGORY_MOOD[category];
  return (
    <Sheet title="Create Dungeon" onClose={onClose}>
      <Input placeholder="Dungeon name" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Input placeholder="Short description" value={desc} onChange={(e) => setDesc(e.target.value)} />
      <div style={{ fontFamily: bodyFont, fontSize: 12.5, color: C.sub, marginBottom: 8, fontWeight: 600 }}>CATEGORY</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {Object.keys(CATEGORY_SEEDS).map((c) => {
          const mood = CATEGORY_MOOD[c];
          const active = category === c;
          return <button key={c} onClick={() => setCategory(c)} style={{ padding: "8px 14px", borderRadius: 12, border: `1px solid ${active ? mood : C.border}`, background: active ? `${mood}22` : C.surface, color: active ? mood : C.sub, fontFamily: bodyFont, fontWeight: 600, fontSize: 12, cursor: "pointer" }}>{c}</button>;
        })}
      </div>
      <div style={{ fontFamily: bodyFont, fontSize: 12.5, color: C.sub, marginBottom: 8, fontWeight: 600 }}>RANK</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {RANKS.map((r) => (
          <button key={r} onClick={() => setRank(r)} style={{ flex: 1, padding: "10px 0", borderRadius: 12, border: `1px solid ${rank === r ? rankColor(r) : C.border}`, background: rank === r ? `${rankColor(r)}22` : C.surface, color: rank === r ? rankColor(r) : C.sub, fontFamily: headFont, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{r}</button>
        ))}
      </div>
      <div style={{ fontFamily: bodyFont, fontSize: 12, color: C.sub, marginBottom: 18 }}>{RANK_FIXED[rank].days} days · +{RANK_FIXED[rank].xp} XP total</div>
      <button disabled={!title.trim()} onClick={() => onCreate({ title: title.trim(), desc: desc.trim() || "Custom hunter dungeon.", category, rank })} style={{ width: "100%", padding: "14px 0", border: "none", borderRadius: 16, cursor: title.trim() ? "pointer" : "default", background: title.trim() ? catColor : C.surfaceAlt, color: title.trim() ? C.bg : C.faint, fontFamily: headFont, fontWeight: 700, fontSize: 14.5 }}>Create & Join</button>
    </Sheet>
  );
}
function DungeonsScreen({ state, allDefs, checkIn, restartDungeon, joinDungeon, subTab, setSubTab }) {
  const [openId, setOpenId] = useState(null);
  const open = state.myDungeons.find((d) => d.dungeonId === openId) || null;
  const [preview, setPreview] = useState(null);
  const [cat, setCat] = useState("All");
  const joinedIds = state.myDungeons.map((d) => d.dungeonId);
  const filtered = cat === "All" ? allDefs : allDefs.filter((d) => d.category === cat);
  return (
    <div style={{ padding: "22px 18px 110px" }}>
      <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 22, color: C.text, marginBottom: 16 }}>Dungeons</div>
      <div style={{ display: "flex", background: C.surface, borderRadius: 14, padding: 4, marginBottom: 18, border: `1px solid ${C.border}` }}>
        {[["explore", "Explore Dungeons"], ["active", "Active Dungeons"]].map(([id, label]) => (
          <button key={id} onClick={() => setSubTab(id)} style={{ flex: 1, padding: "9px 0", borderRadius: 10, border: "none", cursor: "pointer", background: subTab === id ? C.emberSoft : "transparent", color: subTab === id ? C.ember : C.sub, fontFamily: bodyFont, fontWeight: 700, fontSize: 12.5 }}>{label}</button>
        ))}
      </div>

      {subTab === "explore" && (
        <>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 16, paddingBottom: 4 }}>
            {CATEGORIES.map((c) => {
              const mood = c === "All" ? C.ember : CATEGORY_MOOD[c];
              const active = cat === c;
              return <button key={c} onClick={() => setCat(c)} style={{ flexShrink: 0, padding: "7px 14px", borderRadius: 20, border: `1px solid ${active ? mood : C.border}`, background: active ? `${mood}22` : C.surface, color: active ? mood : C.sub, fontFamily: bodyFont, fontWeight: 600, fontSize: 12, cursor: "pointer" }}>{c}</button>;
            })}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map((d) => {
              const color = rankColor(d.rank);
              const joined = joinedIds.includes(d.id);
              return (
                <Card key={d.id} onClick={() => setPreview(d)} style={{ borderColor: `${color}33`, cursor: "pointer" }}>
                  <Pill color={color}>{d.rank}-RANK</Pill>
                  <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 15, color: C.text, marginTop: 8 }}>{d.title}</div>
                  <div style={{ fontFamily: bodyFont, fontSize: 12.5, color: C.sub, marginTop: 4, lineHeight: 1.4 }}>{d.desc}</div>
                  {joined && <div style={{ marginTop: 10 }}><Pill color={C.green}>Joined</Pill></div>}
                </Card>
              );
            })}
          </div>
        </>
      )}

      {subTab === "active" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {state.myDungeons.length === 0 && <div style={{ textAlign: "center", color: C.faint, fontFamily: bodyFont, fontSize: 13.5, padding: 26 }}>No dungeons joined yet. Explore to get started.</div>}
          {state.myDungeons.map((d) => {
            const def = allDefs.find((x) => x.id === d.dungeonId);
            if (!def) return null;
            const color = rankColor(def.rank);
            const { days } = RANK_FIXED[def.rank];
            const pct = Math.round((d.checkins.length / days) * 100);
            const status = dungeonStatus(d, def);
            const failed = status === "failed";
            return (
              <Card key={d.dungeonId} onClick={() => setOpenId(d.dungeonId)} style={{ borderColor: failed ? `${C.red}55` : `${color}33`, cursor: "pointer", opacity: failed ? 0.92 : 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <Pill color={color}>{def.rank}-RANK</Pill>
                      {failed && <Pill color={C.red}>FAILED</Pill>}
                      {status === "completed" && <Pill color={C.green}>COMPLETED</Pill>}
                    </div>
                    <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 16, color: C.text, marginTop: 8 }}>{def.title}</div>
                    <div style={{ fontFamily: bodyFont, fontSize: 12, color: C.sub, marginTop: 2 }}>{def.category} · Day {d.checkins.length}/{days}</div>
                  </div>
                  <ChevronRight size={18} color={C.faint} />
                </div>
                <div style={{ height: 6, background: C.surfaceAlt, borderRadius: 4, marginTop: 14, overflow: "hidden" }}><div style={{ height: "100%", width: `${pct}%`, background: failed ? C.red : color, borderRadius: 4 }} /></div>
              </Card>
            );
          })}
        </div>
      )}

      {open && (() => { const def = allDefs.find((x) => x.id === open.dungeonId); return def && <DungeonDetail dungeon={open} def={def} status={dungeonStatus(open, def)} onClose={() => setOpenId(null)} onCheckIn={checkIn} onRestart={restartDungeon} />; })()}
      {preview && <DungeonPreview def={preview} joined={joinedIds.includes(preview.id)} onClose={() => setPreview(null)} onJoin={() => { joinDungeon(preview.id); setPreview(null); setSubTab("active"); }} />}
    </div>
  );
}

/* ============================= Achievements screen ============================= */
function AchievementsScreen({ state, onClose }) {
  const [cat, setCat] = useState("All");
  const all = buildAchievements(state);
  const filtered = cat === "All" ? all : all.filter((a) => a.cat === cat);
  const unlockedCount = all.filter((a) => a.unlocked).length;
  return (
    <Sheet title={`Achievements · ${unlockedCount}/${all.length}`} onClose={onClose}>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 16, paddingBottom: 4 }}>
        {ACH_CATS.map((c) => (
          <button key={c} onClick={() => setCat(c)} style={{ flexShrink: 0, padding: "7px 14px", borderRadius: 20, border: `1px solid ${cat === c ? C.ember : C.border}`, background: cat === c ? C.emberSoft : C.surface, color: cat === c ? C.ember : C.sub, fontFamily: bodyFont, fontWeight: 600, fontSize: 12, cursor: "pointer" }}>{c}</button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {filtered.map((a) => (
          <Card key={a.id} style={{ padding: 14, opacity: a.unlocked ? 1 : 0.55 }}>
            <div style={{ width: 36, height: 36, borderRadius: 12, background: a.unlocked ? C.emberSoft : C.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
              {a.unlocked ? <Award size={17} color={C.ember} /> : <Lock size={14} color={C.faint} />}
            </div>
            <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 12.5, color: a.unlocked ? C.text : C.sub }}>{a.title}</div>
            <div style={{ fontFamily: bodyFont, fontSize: 10, color: C.faint, marginTop: 2 }}>{a.sub}</div>
            <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 10.5, color: C.ember, marginTop: 6 }}>+{a.xp} XP</div>
          </Card>
        ))}
      </div>
    </Sheet>
  );
}

/* ============================= Stats ============================= */
function ActivityHeatmap({ activity }) {
  const days = [];
  for (let i = 69; i >= 0; i--) days.push(addDays(todayStr(), -i));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 5 }}>
      {days.map((d) => {
        const c = activity[d] || 0;
        const opacity = c === 0 ? 0.08 : Math.min(1, 0.3 + c * 0.2);
        return <div key={d} style={{ aspectRatio: "1", borderRadius: 5, background: C.ember, opacity }} />;
      })}
    </div>
  );
}
function StatsScreen({ state }) {
  const [showAch, setShowAch] = useState(false);
  const totalXP = totalXPEarned(state);
  const ach = buildAchievements(state);
  const unlockedCount = ach.filter((a) => a.unlocked).length;
  const radarData = TAGS.map((t) => ({ subject: t, value: state.archetypeCounts[t] || 0 }));
  const maxArch = Math.max(1, ...TAGS.map((t) => state.archetypeCounts[t] || 0));
  return (
    <div style={{ padding: "22px 18px 110px" }}>
      <div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 22, color: C.text, marginBottom: 16 }}>Stats</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        {[{ label: "Total XP", value: totalXP, color: C.ember }, { label: "Best Streak", value: `${state.bestStreak}d`, color: "#FF8A5B" }, { label: "Completed", value: state.completedCount, color: "#5EA8FF" }, { label: "Level", value: state.level, color: C.violet }].map((t, i) => (
          <Card key={i}><div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 24, color: t.color }}>{t.value}</div><div style={{ fontFamily: bodyFont, fontSize: 12, color: C.sub, marginTop: 4 }}>{t.label}</div></Card>
        ))}
      </div>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 15, color: C.text, marginBottom: 4 }}>Archetype Distribution</div>
        <div style={{ height: 190 }}>
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData} outerRadius="72%">
              <PolarGrid stroke={C.border} />
              <PolarAngleAxis dataKey="subject" tick={{ fill: C.sub, fontSize: 10, fontFamily: bodyFont }} />
              <Radar dataKey="value" stroke={C.ember} fill={C.ember} fillOpacity={0.35} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 15, color: C.text, marginBottom: 12 }}>Annual Activity</div>
        <ActivityHeatmap activity={state.activity} />
      </Card>

      <Card onClick={() => setShowAch(true)} style={{ cursor: "pointer" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Award size={18} color={C.ember} />
            <div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 15, color: C.text }}>Achievements</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontFamily: bodyFont, fontSize: 12.5, color: C.sub }}>{unlockedCount}/{ach.length}</span>
            <ChevronRight size={16} color={C.faint} />
          </div>
        </div>
      </Card>
      {showAch && <AchievementsScreen state={state} onClose={() => setShowAch(false)} />}
    </div>
  );
}

/* ============================= Profile ============================= */
function ProfileScreen({ state, onClose, onPhoto, onNameChange, onLogout, onToggleSound }) {
  const fileRef = useRef(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(state.name);
  const rank = rankForLevel(state.level);
  const status = STATUS_BY_RANK[rank];
  const xpNeeded = xpForLevelN(state.level + 1);
  const totalXP = totalXPEarned(state);
  const ach = buildAchievements(state);
  const unlockedCount = ach.filter((a) => a.unlocked).length;
  const [showRanks, setShowRanks] = useState(false);
  const RankIcon = RANK_ICON[rank];
  const nextRank = RANKS[RANKS.indexOf(rank) + 1];
  const ratingTarget = nextRank ? xpToReachLevel(RANK_START[nextRank]) : null;
  return (
    <>
    <Sheet hideHeader onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 14 }}>
        <button onClick={() => fileRef.current?.click()} style={{ position: "relative", width: 96, height: 96, borderRadius: "50%", border: `3px solid ${rankColor(rank)}`, background: state.photo ? `url(${state.photo})` : C.surfaceAlt, backgroundSize: "cover", backgroundPosition: "center", cursor: "pointer", padding: 0, marginBottom: 10 }}>
          {!state.photo && <Camera size={26} color={C.faint} style={{ position: "absolute", inset: 0, margin: "auto" }} />}
          <div style={{ position: "absolute", bottom: 0, right: 0, width: 32, height: 32, borderRadius: "50%", background: C.ember, display: "flex", alignItems: "center", justifyContent: "center", border: `3px solid ${C.bg}` }}><Camera size={14} color={C.bg} /></div>
        </button>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => { const f = e.target.files?.[0]; if (f) onPhoto(await resizeImageFile(f)); }} />
        {editingName ? (
          <input autoFocus value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} onBlur={() => { onNameChange(nameDraft.trim() || state.name); setEditingName(false); }} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} style={{ background: "transparent", border: "none", borderBottom: `1px solid ${C.border}`, textAlign: "center", fontFamily: headFont, fontWeight: 800, fontSize: 22, color: C.text, padding: 4, outline: "none" }} />
        ) : (
          <div onClick={() => setEditingName(true)} style={{ fontFamily: headFont, fontWeight: 800, fontSize: 22, color: C.text, cursor: "pointer" }}>{state.name}</div>
        )}
      </div>

      <button onClick={() => setShowRanks(true)} style={{ width: "calc(100% - 38px)", margin: "0 auto", display: "flex", alignItems: "center", gap: 10, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 18, padding: "10px 16px", cursor: "pointer" }}>
        <div style={{ width: 26, height: 26, borderRadius: 8, background: `${rankColor(rank)}22`, display: "flex", alignItems: "center", justifyContent: "center" }}><RankIcon size={15} color={rankColor(rank)} /></div>
        <span style={{ flex: 1, textAlign: "left", fontFamily: headFont, fontWeight: 800, fontSize: 15.5, color: C.text }}>{rank}-Rank</span>
        <ChevronDown size={16} color={C.sub} />
      </button>

      <div style={{ display: "flex", justifyContent: "center", margin: "22px 0 32px" }}><RankBanner rank={rank} width={100} className="bannerFloat" /></div>

      <div style={{ marginBottom: 22 }}>
        <div style={{ height: 10, background: C.surfaceAlt, border: `1px solid ${C.border}`, borderRadius: 6, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${ratingTarget ? Math.min(100, (totalXP / ratingTarget) * 100) : 100}%`, background: rankColor(rank), borderRadius: 6, transition: "width 0.8s" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }}>
          <span style={{ fontFamily: bodyFont, fontSize: 12, letterSpacing: 0.4, color: C.sub }}>RANK RATING</span>
          <span style={{ fontFamily: bodyFont, fontSize: 14 }}>{ratingTarget ? <><b style={{ color: rankColor(rank), fontWeight: 700 }}>{totalXP.toLocaleString()}</b><span style={{ color: C.text, fontWeight: 500 }}>/{ratingTarget.toLocaleString()}</span></> : <b style={{ color: rankColor(rank), fontWeight: 700 }}>MAX</b>}</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        <Card style={{ textAlign: "center" }}><div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 27, color: C.text }}>{state.level}</div><div style={{ fontFamily: bodyFont, fontSize: 12, letterSpacing: 0.4, color: C.sub, marginTop: 4 }}>LEVEL</div></Card>
        <Card style={{ textAlign: "center" }}><div style={{ fontFamily: headFont, fontWeight: 800, fontSize: 27, color: C.ember }}>{totalXP.toLocaleString()}</div><div style={{ fontFamily: bodyFont, fontSize: 12, letterSpacing: 0.4, color: C.sub, marginTop: 4 }}>TOTAL XP</div></Card>
      </div>

      <Card style={{ marginBottom: 18 }}>
        <div style={{ fontFamily: bodyFont, fontSize: 13, color: C.sub, marginBottom: 6 }}>{state.xp} / {xpNeeded} XP to next level</div>
        <div style={{ height: 6, background: C.surfaceAlt, borderRadius: 4, overflow: "hidden" }}><div style={{ height: "100%", width: `${(state.xp / xpNeeded) * 100}%`, background: rankColor(rank), borderRadius: 4 }} /></div>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
        <Card style={{ textAlign: "center", padding: 12 }}><Award size={18} color={C.ember} style={{ marginBottom: 6 }} /><div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 15, color: C.text }}>{unlockedCount}/{ach.length}</div><div style={{ fontFamily: bodyFont, fontSize: 10, color: C.sub, marginTop: 2 }}>Achievements</div></Card>
        <Card style={{ textAlign: "center", padding: 12 }}><Flame size={18} color="#FF8A5B" style={{ marginBottom: 6 }} /><div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 15, color: C.text }}>{state.bestStreak}d</div><div style={{ fontFamily: bodyFont, fontSize: 10, color: C.sub, marginTop: 2 }}>Best Streak</div></Card>
        <Card style={{ textAlign: "center", padding: 12 }}><Gauge size={18} color={C.violet} style={{ marginBottom: 6 }} /><div style={{ fontFamily: headFont, fontWeight: 700, fontSize: 15, color: C.text }}>{state.completedCount}</div><div style={{ fontFamily: bodyFont, fontSize: 10, color: C.sub, marginTop: 2 }}>Completed</div></Card>
      </div>

      <div onClick={onToggleSound} style={{ marginTop: 22, display: "flex", alignItems: "center", justifyContent: "space-between", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: "13px 16px", cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {state.soundOn !== false ? <Volume2 size={17} color={C.ember} /> : <VolumeX size={17} color={C.faint} />}
          <span style={{ fontFamily: headFont, fontWeight: 700, fontSize: 13.5, color: C.text }}>Sound effects</span>
        </div>
        <div style={{ width: 40, height: 22, borderRadius: 11, background: state.soundOn !== false ? C.ember : C.surfaceAlt, position: "relative", transition: "background 0.2s" }}>
          <div style={{ position: "absolute", top: 3, left: state.soundOn !== false ? 21 : 3, width: 16, height: 16, borderRadius: "50%", background: C.text, transition: "left 0.2s" }} />
        </div>
      </div>
      <button onClick={onLogout} style={{ width: "100%", marginTop: 12, padding: "13px 0", borderRadius: 14, border: `1px solid ${C.border}`, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer" }}>
        <LogOut size={15} color={C.red} />
        <span style={{ fontFamily: headFont, fontWeight: 700, fontSize: 13.5, color: C.red }}>Log Out</span>
      </button>
    </Sheet>
    {showRanks && <RankListSheet state={state} onClose={() => setShowRanks(false)} />}
    </>
  );
}

/* ============================= Create sheets ============================= */
function CreateQuestSheet({ onClose, onCreate }) {
  const [title, setTitle] = useState("");
  const [tag, setTag] = useState("Physical");
  const [xp, setXp] = useState(15);
  return (
    <Sheet title="New Quest" onClose={onClose}>
      <Input placeholder="Quest name" value={title} onChange={(e) => setTitle(e.target.value)} />
      <div style={{ fontFamily: bodyFont, fontSize: 12.5, color: C.sub, marginBottom: 8, fontWeight: 600 }}>ARCHETYPE</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {TAGS.map((t) => (
          <button key={t} onClick={() => setTag(t)} style={{ padding: "8px 14px", borderRadius: 12, border: `1px solid ${tag === t ? tagColor[t] : C.border}`, background: tag === t ? `${tagColor[t]}22` : C.surface, color: tag === t ? tagColor[t] : C.sub, fontFamily: bodyFont, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>{t}</button>
        ))}
      </div>
      <div style={{ fontFamily: bodyFont, fontSize: 12.5, color: C.sub, marginBottom: 8, fontWeight: 600 }}>XP REWARD</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {[10, 15, 20, 25, 30].map((v) => (
          <button key={v} onClick={() => setXp(v)} style={{ flex: 1, padding: "10px 0", borderRadius: 12, border: `1px solid ${xp === v ? C.ember : C.border}`, background: xp === v ? C.emberSoft : C.surface, color: xp === v ? C.ember : C.sub, fontFamily: headFont, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{v}</button>
        ))}
      </div>
      <button disabled={!title.trim()} onClick={() => onCreate({ title: title.trim(), tag, xp })} style={{ width: "100%", padding: "14px 0", border: "none", borderRadius: 16, cursor: title.trim() ? "pointer" : "default", background: title.trim() ? C.ember : C.surfaceAlt, color: title.trim() ? C.bg : C.faint, fontFamily: headFont, fontWeight: 700, fontSize: 14.5 }}>Create Quest</button>
    </Sheet>
  );
}

/* ============================= Bottom Nav ============================= */
function BottomNav({ tab, setTab, onAdd }) {
  const items = [{ id: "home", icon: Home }, { id: "quests", icon: CheckCircle2 }, { id: "add", icon: Plus }, { id: "dungeons", icon: Compass }, { id: "stats", icon: BarChart3 }];
  return (
    <div style={{ position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 460, padding: "0 0 20px", zIndex: 50 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-around", background: "rgba(18,21,28,0.9)", backdropFilter: "blur(14px)", border: `1px solid ${C.border}`, borderRadius: 26, padding: "11px 8px" }}>
        {items.map((it) => {
          const Icon = it.icon;
          if (it.id === "add") return <button key={it.id} onClick={onAdd} style={{ width: 52, height: 52, minWidth: 52, borderRadius: "50%", border: "none", cursor: "pointer", background: `linear-gradient(135deg, ${C.ember}, #C96A22)`, display: "flex", alignItems: "center", justifyContent: "center", marginTop: -18, boxShadow: `0 6px 18px ${C.emberSoft}` }}><Icon size={22} color="#0B0D12" strokeWidth={2.5} /></button>;
          const active = tab === it.id;
          return <button key={it.id} onClick={() => setTab(it.id)} style={{ background: "transparent", border: "none", cursor: "pointer", padding: "8px 16px", borderRadius: 14 }}><Icon size={20} color={active ? C.ember : C.faint} /></button>;
        })}
      </div>
    </div>
  );
}

/* ============================= persistence ============================= */
function useAppState() {
  const [state, setState] = useState(() => {
    try { const saved = localStorage.getItem("hunterapp_state"); return saved ? { ...DEFAULT_STATE, ...JSON.parse(saved) } : DEFAULT_STATE; } catch { return DEFAULT_STATE; }
  });
  useEffect(() => { try { localStorage.setItem("hunterapp_state", JSON.stringify(state)); } catch {} }, [state]);
  return [state, setState];
}

/* ============================= App ============================= */
export default function App() {
  const [state, setState] = useAppState();
  const [tab, setTab] = useState("home");
  const [sheet, setSheet] = useState(null);
  const [dungeonSubTab, setDungeonSubTab] = useState("active");
  const [confirmQuest, setConfirmQuest] = useState(null);
  const allDefs = useRef([...DUNGEON_LIBRARY, ...state.customDungeonDefs]).current;
  const prevUnlocked = useRef(null);
  const prevLevel = useRef(null);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
    return () => document.head.removeChild(link);
  }, []);

  useEffect(() => { setSoundEnabled(state.soundOn !== false); }, [state.soundOn]);

  useEffect(() => {
    const ach = buildAchievements(state);
    const unlockedIds = new Set(ach.filter((a) => a.unlocked).map((a) => a.id));
    if (prevUnlocked.current === null) { prevUnlocked.current = unlockedIds; return; }
    const fresh = ach.filter((a) => a.unlocked && !prevUnlocked.current.has(a.id));
    fresh.forEach((a) => emitToast({ kind: "milestone", text: `Unlocked: ${a.title}` }));
    if (fresh.length) playSfx("achievement");
    prevUnlocked.current = unlockedIds;
  }, [state]);

  useEffect(() => {
    if (prevLevel.current !== null && state.level > prevLevel.current) { playSfx("levelUp"); emitToast({ kind: "milestone", text: `Level up! Level ${state.level}` }); }
    prevLevel.current = state.level;
  }, [state.level]);

  useEffect(() => {
    const notified = state.failNotified || [];
    const fresh = state.myDungeons.filter((d) => {
      const def = allDefs.find((x) => x.id === d.dungeonId);
      return def && dungeonStatus(d, def) === "failed" && !notified.includes(d.dungeonId + ":" + d.joinedAt);
    });
    if (!fresh.length) return;
    playSfx("dungeonFail");
    fresh.forEach((d) => emitToast({ kind: "penalty", text: `Dungeon failed: ${allDefs.find((x) => x.id === d.dungeonId).title}` }));
    setState((s) => ({ ...s, failNotified: [...(s.failNotified || []), ...fresh.map((d) => d.dungeonId + ":" + d.joinedAt)] }));
    // eslint-disable-next-line
  }, [state.myDungeons, state.failNotified]);

  useEffect(() => {
    const today = todayStr();
    if (state.lastPenaltyCheckDate === today) return;
    const yesterday = addDays(today, -1);
    if (state.lastPenaltyCheckDate !== null && Object.keys(state.questActivity).length > 0) {
      const doneYesterday = state.questActivity[yesterday] || 0;
      if (doneYesterday < 1) { playSfx("penalty"); setState((s) => { const { level, xp } = addXp(s, -50); emitToast({ kind: "penalty", text: "-50 XP — missed quests yesterday" }); return { ...s, level, xp, lastPenaltyCheckDate: today }; }); return; }
    }
    setState((s) => ({ ...s, lastPenaltyCheckDate: today }));
    // eslint-disable-next-line
  }, []);

  function completeQuest(id) {
    const today = todayStr();
    const curQuest = state.quests.find((x) => x.id === id);
    if (curQuest) playSfx(curQuest.lastCompletedDate === today ? "questUndo" : "questDone");
    setState((s) => {
      const q = s.quests.find((x) => x.id === id);
      if (!q) return s;
      const alreadyDone = q.lastCompletedDate === today;
      const delta = alreadyDone ? -q.xp : q.xp;
      const { level, xp } = addXp(s, delta);
      const streakInfo = (() => {
        if (alreadyDone || s.lastActiveDate === today) return { currentStreak: s.currentStreak, bestStreak: s.bestStreak };
        const yesterday = addDays(today, -1);
        const cur = s.lastActiveDate === yesterday ? s.currentStreak + 1 : 1;
        return { currentStreak: cur, bestStreak: Math.max(s.bestStreak, cur) };
      })();
      if (!alreadyDone) emitToast({ kind: "xp", text: `+${q.xp} XP earned` });
      return {
        ...s, level, xp, ...streakInfo,
        lastActiveDate: alreadyDone ? s.lastActiveDate : today,
        completedCount: s.completedCount + (alreadyDone ? -1 : 1),
        activity: { ...s.activity, [today]: Math.max(0, (s.activity[today] || 0) + (alreadyDone ? -1 : 1)) },
        archetypeCounts: { ...s.archetypeCounts, [q.tag]: Math.max(0, (s.archetypeCounts[q.tag] || 0) + (alreadyDone ? -1 : 1)) },
        quests: s.quests.map((x) => x.id === id ? { ...x, lastCompletedDate: alreadyDone ? null : today, timesCompleted: (x.timesCompleted || 0) + (alreadyDone ? -1 : 1) } : x),
        questActivity: { ...s.questActivity, [today]: Math.max(0, (s.questActivity[today] || 0) + (alreadyDone ? -1 : 1)) },
      };
    });
  }
  function createQuest(data) { playSfx("create"); setState((s) => ({ ...s, quests: [...s.quests, { id: "q" + Date.now(), ...data, lastCompletedDate: null, timesCompleted: 0 }] })); setSheet(null); setTab("quests"); }
  function joinDungeon(id, customDef) {
    playSfx("join");
    setState((s) => {
      let defId = id;
      let newCustom = s.customDungeonDefs;
      if (customDef) { defId = "custom-" + Date.now(); newCustom = [...s.customDungeonDefs, { ...customDef, id: defId, days: RANK_FIXED[customDef.rank].days, xp: RANK_FIXED[customDef.rank].xp }]; allDefs.push(newCustom[newCustom.length - 1]); }
      if (s.myDungeons.some((d) => d.dungeonId === defId)) return s;
      return { ...s, customDungeonDefs: newCustom, myDungeons: [...s.myDungeons, { dungeonId: defId, joinedAt: todayStr(), checkins: [], streak: 0 }] };
    });
    setTab("dungeons");
    setDungeonSubTab("active");
  }
  function checkIn(id) {
    const today = todayStr();
    const dg = state.myDungeons.find((x) => x.dungeonId === id);
    const dfn = allDefs.find((x) => x.id === id);
    if (dg && dfn && !dg.checkins.includes(today) && dungeonStatus(dg, dfn, today) === "active") playSfx(dg.checkins.length + 1 >= RANK_FIXED[dfn.rank].days ? "dungeonComplete" : "dungeonCheckIn");
    setState((s) => {
      const d = s.myDungeons.find((x) => x.dungeonId === id);
      if (!d || d.checkins.includes(today)) return s;
      const def = allDefs.find((x) => x.id === id);
      if (dungeonStatus(d, def, today) !== "active") return s;
      const { days, xp } = RANK_FIXED[def.rank];
      const perDay = Math.round(xp / days);
      const { level, xp: newXp } = addXp(s, perDay);
      const arch = DUNGEON_TO_ARCHETYPE[def.category];
      emitToast({ kind: "xp", text: `+${perDay} XP — checked in` });
      return {
        ...s, level, xp: newXp,
        completedCount: s.completedCount + 1,
        activity: { ...s.activity, [today]: (s.activity[today] || 0) + 1 },
        archetypeCounts: arch ? { ...s.archetypeCounts, [arch]: (s.archetypeCounts[arch] || 0) + 1 } : s.archetypeCounts,
        myDungeons: s.myDungeons.map((x) => x.dungeonId === id ? { ...x, checkins: [...x.checkins, today], streak: (x.checkins[x.checkins.length - 1] === addDays(today, -1) ? x.streak : 0) + 1 } : x),
      };
    });
  }
  function restartDungeon(id) {
    playSfx("restart");
    setState((s) => ({ ...s, myDungeons: s.myDungeons.map((x) => x.dungeonId === id ? { ...x, joinedAt: todayStr(), checkins: [], streak: 0, restarts: (x.restarts || 0) + 1 } : x) }));
    emitToast({ kind: "xp", text: "Dungeon restarted — day 1" });
  }
  function deleteQuest(id) {
    playSfx("delete");
    setState((s) => ({ ...s, quests: s.quests.filter((q) => q.id !== id) }));
    setConfirmQuest(null);
  }

  if (!state.registered) {
    return <AuthScreen onAuth={({ name, email }) => setState((s) => ({ ...s, registered: true, email, ...(name ? { name } : {}) }))} />;
  }

  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", justifyContent: "center" }}>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; }
        @media (prefers-reduced-motion: reduce) { .auraGlow, .bannerEnter, .bannerFloat { animation: none !important; } }
        .bannerEnter { animation: bannerDrop 0.95s cubic-bezier(.2,.8,.3,1) 0.2s both; transform-origin: top center; }
        .bannerFloat { animation: bannerFloat 3.4s ease-in-out infinite; }
        @keyframes bannerDrop { 0% { opacity: 0; transform: translateY(-46px) scaleY(0.55); } 55% { opacity: 1; transform: translateY(5px) scaleY(1.05); } 100% { opacity: 1; transform: translateY(0) scaleY(1); } }
        @keyframes bannerFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        .auraGlow { animation: pulse 3.2s ease-in-out infinite; }
        @keyframes pulse { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }
      `}</style>
      <ToastLayer />
      <div style={{ width: "100%", maxWidth: 460, minHeight: "100vh" }}>
        {tab === "home" && <HomeScreen state={state} completeQuest={completeQuest} onAvatar={() => setSheet("profile")} onDeleteQuest={setConfirmQuest} onRanks={() => setSheet("ranks")} />}
        {tab === "quests" && <QuestsScreen state={state} completeQuest={completeQuest} onDeleteQuest={setConfirmQuest} />}
        {tab === "dungeons" && <DungeonsScreen state={state} allDefs={allDefs} checkIn={checkIn} restartDungeon={restartDungeon} joinDungeon={joinDungeon} subTab={dungeonSubTab} setSubTab={setDungeonSubTab} />}
        {tab === "stats" && <StatsScreen state={state} />}
        <BottomNav tab={tab} setTab={(t) => { if (t !== tab) playSfx("tap"); setTab(t); }} onAdd={() => { playSfx("tap"); setSheet("pick"); }} />
      </div>

      {sheet === "pick" && (
        <Sheet title="Create New" onClose={() => setSheet(null)}>
          <button onClick={() => setSheet("quest")} style={{ width: "100%", textAlign: "left", padding: "16px", borderRadius: 16, border: `1px solid ${C.border}`, background: C.surface, marginBottom: 10, cursor: "pointer", fontFamily: headFont, fontWeight: 700, fontSize: 14.5, color: C.text }}>New Quest</button>
          <button onClick={() => { setSheet(null); setTab("dungeons"); setDungeonSubTab("explore"); }} style={{ width: "100%", textAlign: "left", padding: "16px", borderRadius: 16, border: `1px solid ${C.border}`, background: C.surface, marginBottom: 10, cursor: "pointer", fontFamily: headFont, fontWeight: 700, fontSize: 14.5, color: C.text }}>Explore Dungeons</button>
          <button onClick={() => setSheet("dungeon-create")} style={{ width: "100%", textAlign: "left", padding: "16px", borderRadius: 16, border: `1px solid ${C.ember}55`, background: C.emberSoft, cursor: "pointer", fontFamily: headFont, fontWeight: 700, fontSize: 14.5, color: C.ember }}>Create Dungeon</button>
        </Sheet>
      )}
      {confirmQuest && (
        <Sheet title="Delete quest?" onClose={() => setConfirmQuest(null)}>
          <div style={{ fontFamily: bodyFont, fontSize: 14, color: C.sub, marginBottom: 20, lineHeight: 1.5 }}>"{confirmQuest.title}" hamesha ke liye hat jayega. Jo XP pehle mil chuka hai wo rahega.</div>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={() => setConfirmQuest(null)} style={{ flex: 1, padding: "13px 0", borderRadius: 14, border: `1px solid ${C.border}`, background: C.surface, color: C.text, fontFamily: headFont, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Cancel</button>
            <button onClick={() => deleteQuest(confirmQuest.id)} style={{ flex: 1, padding: "13px 0", borderRadius: 14, border: "none", background: C.red, color: C.bg, fontFamily: headFont, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Delete</button>
          </div>
        </Sheet>
      )}
      {sheet === "ranks" && <RankListSheet state={state} onClose={() => setSheet(null)} />}
      {sheet === "quest" && <CreateQuestSheet onClose={() => setSheet(null)} onCreate={createQuest} />}
      {sheet === "dungeon-create" && <CreateDungeonForm onClose={() => setSheet(null)} onCreate={(def) => { joinDungeon(null, def); setSheet(null); setTab("dungeons"); }} />}
      {sheet === "profile" && <ProfileScreen state={state} onClose={() => setSheet(null)} onPhoto={(photo) => setState((s) => ({ ...s, photo }))} onNameChange={(name) => setState((s) => ({ ...s, name }))} onLogout={() => { setState((s) => ({ ...s, registered: false })); setSheet(null); }} onToggleSound={() => { const next = state.soundOn === false; setSoundEnabled(next); if (next) playSfx("create"); setState((s) => ({ ...s, soundOn: next })); }} />}
    </div>
  );
}
