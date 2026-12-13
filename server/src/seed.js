/* eslint-disable no-console */
/**
 * Demo data for every module.
 *   npm run seed        -> loads it into MONGO_URI
 *   npm run demo        -> (see demo.js) uses it with a throwaway in-memory MongoDB
 * Login: demo@onedesk.dev / demo1234   (public portfolio: /api/public/portfolio/jaibalaji)
 */
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const User = require('./modules/auth/User.model');
const { Profile, PortfolioItem } = require('./modules/portfolio/portfolio.models');
const { Group, Expense } = require('./modules/expenses/expenses.models');
const { Subject, Task } = require('./modules/study/study.models');
const Snippet = require('./modules/snippets/snippets.model');
const { splitEqually } = require('./modules/expenses/splits');

const day = (offset) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
};
const month = (y, m) => new Date(Date.UTC(y, m - 1, 1));

/** Inserts the demo user and data. Expects an open Mongoose connection. */
async function seedDemoData() {
  const old = await User.findOne({ email: 'demo@onedesk.dev' });
  if (old) {
    const user = old._id;
    await Promise.all([Profile, PortfolioItem, Group, Expense, Subject, Task, Snippet].map((M) => M.deleteMany({ user })));
    await old.deleteOne();
  }
  const user = await User.create({ name: 'Jaibalaji E', username: 'jaibalaji', email: 'demo@onedesk.dev', password: 'demo1234' });
  const u = user._id;

  // ---------- portfolio (from Jaibalaji's resume; phone/personal email left out of the public repo) ----------
  await Profile.create({
    user: u,
    headline: 'Machine Learning Intern · CSE @ KPRIET',
    summary: 'Computer Science & Engineering student at KPR Institute of Engineering and Technology building practical AI: retrieval-augmented chatbots, LLM-based answer evaluation and predictive models trained on real datasets. Looking for internships where I can apply NLP, model optimisation and web engineering to real problems.',
    location: 'Coimbatore, Tamil Nadu',
    contactEmail: 'demo@onedesk.dev',
    links: [
      { label: 'GitHub', url: 'https://github.com/JAIBALAJI-E' },
      { label: 'LeetCode', url: 'https://leetcode.com/u/JAIBALAJI-E1/' },
      { label: 'HackerRank', url: 'https://www.hackerrank.com/profile/jaibalajieswara1' },
    ],
    skills: [
      { category: 'Languages', items: ['Python', 'Java', 'JavaScript', 'SQL'] },
      { category: 'ML & AI', items: ['Scikit-learn', 'Pandas', 'NumPy', 'Deep Learning', 'NLP', 'RAG', 'LLMs', 'Rasa', 'mBERT / XLM-R'] },
      { category: 'Web & tools', items: ['React', 'Node.js', 'Express', 'MongoDB', 'Django', 'Streamlit', 'Power BI', 'Git', 'Linux (RHCSA)'] },
      { category: 'Spoken', items: ['English', 'Tamil', 'Hindi (intermediate)', 'German (basics)'] },
    ],
    isPublic: true,
  });
  await PortfolioItem.create([
    // Projects
    { user: u, type: 'project', title: 'OneDesk', subtitle: 'MERN personal hub', featured: true, current: true, startDate: month(2026, 12),
      description: 'Study planner, expense splitter, snippet vault and portfolio/resume manager in one MERN app.',
      bullets: ['Integer-paise expense splitting with a greedy settle-up algorithm (property-tested)', 'Public JSON API that feeds a personal portfolio site; printable resume from the same data'],
      tags: ['React', 'Express', 'MongoDB', 'Node.js'], repoUrl: 'https://github.com/JAIBALAJI-E/onedesk' },
    { user: u, type: 'project', title: 'Evaluation LLM', subtitle: 'Automatic answer-script grader', featured: true, current: true, startDate: month(2026, 4),
      description: 'LLM that assesses student answers against the question paper and answer key, scoring by expected keywords and generating feedback.',
      tags: ['LLMs', 'RAG', 'Python'] },
    { user: u, type: 'project', title: 'Project DIA', subtitle: 'Document Q&A assistant', startDate: month(2026, 3), endDate: month(2026, 4),
      description: 'AI assistant that answers questions from uploaded PDFs using LLMs and semantic search (RAG).',
      bullets: ['Converts documents into embeddings and retrieves relevant passages to ground answers', 'CLI and Streamlit web UI'],
      tags: ['Python', 'RAG', 'Embeddings', 'Streamlit'] },
    { user: u, type: 'project', title: 'AI Driven Public Health Chatbot', startDate: month(2025, 10), endDate: month(2025, 12),
      description: 'Health guidance and symptom-based suggestions using NLP and machine learning.',
      bullets: ['Intent and entity detection for personalised disease insights, home-care advice and emergency support', 'Multilingual, with WhatsApp/SMS integration'],
      tags: ['Rasa', 'XLM-R', 'mBERT', 'NLP'] },
    { user: u, type: 'project', title: 'Health Chatbot', subtitle: 'RAG over medical documents', startDate: month(2025, 6), endDate: month(2025, 8),
      description: 'Answers health queries using LLMs and semantic search over medical documents.', tags: ['LLMs', 'RAG', 'Streamlit'] },
    { user: u, type: 'project', title: 'AI Multi-modal Translator', subtitle: 'Sign language & Morse integration', startDate: month(2024, 1), endDate: month(2024, 3),
      description: 'Deep-learning system that translates between voice, text, sign language and Morse code to bridge different communication abilities.',
      tags: ['Deep Learning', 'Computer Vision', 'Python'] },
    // Experience
    { user: u, type: 'experience', title: 'Machine Learning Intern', subtitle: 'Elysian Business Intelligence Solutions Pvt Ltd', startDate: month(2025, 12), endDate: month(2026, 1),
      bullets: ['Data preprocessing, feature extraction and model development with pandas, NumPy and scikit-learn', 'Built and evaluated predictive models; improved performance through parameter tuning and testing'],
      tags: ['Python', 'scikit-learn', 'pandas'] },
    { user: u, type: 'experience', title: 'Machine Learning Intern', subtitle: 'Cognifyz IT Solutions Pvt. Ltd', startDate: month(2026, 6), endDate: month(2026, 7), tags: ['Machine Learning'] },
    { user: u, type: 'experience', title: 'Machine Learning Intern', subtitle: 'Tamizhan Skills (RISE 5.0)', startDate: month(2026, 6), endDate: month(2026, 7), tags: ['Machine Learning'] },
    // Education
    { user: u, type: 'education', title: 'B.E. Computer Science and Engineering', subtitle: 'KPR Institute of Engineering and Technology, Coimbatore', meta: 'CGPA 8.07 (till 4th sem)', current: true, startDate: month(2024, 8) },
    { user: u, type: 'education', title: 'Secondary & Higher Secondary', subtitle: 'The Indian Public School, Erode', startDate: month(2020, 6), endDate: month(2024, 3) },
    // Achievements & certifications
    { user: u, type: 'achievement', title: 'RHCSA - Red Hat Certified System Administrator', subtitle: 'Red Hat',
      description: 'User management, file systems, networking, process control and system security on RHEL.' },
    { user: u, type: 'achievement', title: 'Introduction to Large Language Models', subtitle: 'NPTEL' },
    { user: u, type: 'achievement', title: 'Neural Networks and NLP for Computer Vision', subtitle: 'NPTEL' },
    { user: u, type: 'achievement', title: 'Programming in Java', subtitle: 'NPTEL' },
    { user: u, type: 'achievement', title: 'Artificial Intelligence', subtitle: 'Samsung Innovation Campus' },
    { user: u, type: 'achievement', title: 'Technical Team, Software Development Club (Ignitron)', subtitle: 'KPR Institute of Engineering and Technology',
      description: 'Organised technical events and coding activities for students.' },
  ]);

  // ---------- expenses ----------
  const trip = await Group.create({ user: u, name: 'Goa trip', members: [{ name: user.name, isMe: true }, { name: 'Rahul' }, { name: 'Priya' }, { name: 'Kabir' }] });
  const [me, rahul, priya, kabir] = trip.members.map((m) => m._id);
  const everyone = [me, rahul, priya, kabir];
  const exp = (description, amount, paidBy, people, category, offset) => ({
    user: u, group: trip._id, description, amount, paidBy, splitType: 'equal', shares: splitEqually(amount, people), category, date: day(offset),
  });
  await Expense.create([
    exp('Train tickets', 640000, me, everyone, 'travel', -12),
    exp('Beach shack dinner', 368000, rahul, everyone, 'food', -10),
    exp('Scooter rental', 180000, priya, [me, priya], 'travel', -9),
    exp('Hostel (2 nights)', 720000, kabir, everyone, 'stay', -9),
    { user: u, group: trip._id, kind: 'settlement', description: 'Rahul paid Jaibalaji E', amount: 50000, paidBy: rahul, splitType: 'exact', shares: [{ member: me, amount: 50000 }], date: day(-2) },
  ]);

  const flat = await Group.create({ user: u, name: 'Hostel room 204', members: [{ name: user.name, isMe: true }, { name: 'Arjun' }] });
  const [me2, arjun] = flat.members.map((m) => m._id);
  await Expense.create([
    { user: u, group: flat._id, description: 'Wi-Fi recharge', amount: 59900, paidBy: arjun, shares: splitEqually(59900, [me2, arjun]), category: 'utilities', date: day(-5) },
    { user: u, group: flat._id, description: 'Late-night Maggi supplies', amount: 24000, paidBy: me2, shares: splitEqually(24000, [me2, arjun]), category: 'food', date: day(-1) },
  ]);

  // ---------- study ----------
  const [dbms, os, cn] = await Subject.create([
    { user: u, name: 'Database Management Systems', code: 'CS301', color: '#0ea5e9', examDate: day(9) },
    { user: u, name: 'Operating Systems', code: 'CS302', color: '#f97316', examDate: day(4) },
    { user: u, name: 'Computer Networks', code: 'CS303', color: '#10b981', examDate: day(16) },
  ]);
  const task = (title, subject, dueOffset, extra = {}) => ({ user: u, title, subject, dueDate: dueOffset === null ? undefined : day(dueOffset), ...extra });
  const tasks = await Task.create([
    task('Revise process scheduling (FCFS, SJF, RR)', os._id, -1, { priority: 'high', type: 'study' }),
    task('Submit OS lab record', os._id, 0, { priority: 'high', type: 'lab' }),
    task('Normalization practice questions', dbms._id, 1, { type: 'study' }),
    task('DBMS mini-project report', dbms._id, 3, { priority: 'high', type: 'project' }),
    task('Subnetting worksheet', cn._id, 6, { type: 'assignment' }),
    task('Watch TCP congestion control lecture', cn._id, null, { priority: 'low' }),
    task('ER diagram for library system', dbms._id, -4, { type: 'assignment' }),
    task('Deadlock problems (Banker\'s algorithm)', os._id, -3, {}),
  ]);
  for (const t of [tasks[6], tasks[7]]) {
    t.done = true;
    await t.save();
  }

  // ---------- snippets ----------
  await Snippet.create([
    { user: u, title: 'Free a port on Windows', kind: 'command', language: 'powershell', tags: ['windows', 'node'], pinned: true,
      content: 'netstat -ano | findstr :5000\ntaskkill /PID <pid> /F' },
    { user: u, title: 'Undo last commit (keep changes)', kind: 'command', language: 'bash', tags: ['git'], content: 'git reset --soft HEAD~1' },
    { user: u, title: 'useDebounce hook', kind: 'code', language: 'javascript', tags: ['react', 'hooks'],
      content: "import { useEffect, useState } from 'react';\n\nexport default function useDebounce(value, delay = 350) {\n  const [debounced, setDebounced] = useState(value);\n  useEffect(() => {\n    const t = setTimeout(() => setDebounced(value), delay);\n    return () => clearTimeout(t);\n  }, [value, delay]);\n  return debounced;\n}" },
    { user: u, title: 'Mongo: count by field', kind: 'code', language: 'javascript', tags: ['mongodb'],
      content: "db.tasks.aggregate([\n  { $group: { _id: '$subject', count: { $sum: 1 } } },\n  { $sort: { count: -1 } }\n])" },
    { user: u, title: 'Viva: ACID properties', kind: 'note', tags: ['dbms', 'viva'],
      content: 'Atomicity - all or nothing\nConsistency - valid state to valid state\nIsolation - concurrent txns don\'t interfere\nDurability - committed data survives crashes' },
  ]);

  console.log('Seeded demo data. Login: demo@onedesk.dev / demo1234');
  console.log('Public portfolio: GET /api/public/portfolio/jaibalaji');
}

module.exports = { seedDemoData };

// Run directly: `node src/seed.js` / `npm run seed`
if (require.main === module) {
  connectDB(env.mongoUri)
    .then(seedDemoData)
    .then(disconnectDB)
    .catch(async (err) => {
      console.error(err);
      await disconnectDB();
      process.exit(1);
    });
}
