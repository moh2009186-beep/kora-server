const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const { scrapeMatches, generateMatchEvents, generateLineups, generateStats, generateCommentary, searchMatches } = require('./scraper');

app.get('/api/matches', async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const matches = await scrapeMatches();
    res.json({ success: true, matches, date });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get('/api/matches/today', async (req, res) => {
  try {
    const matches = await scrapeMatches();
    res.json({ success: true, matches });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get('/api/matches/:id/events', (req, res) => {
  try {
    const events = generateMatchEvents(parseInt(req.params.id));
    res.json({ success: true, events });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get('/api/matches/:id/lineups', (req, res) => {
  try {
    const lineups = generateLineups();
    res.json({ success: true, lineups });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get('/api/matches/:id/stats', (req, res) => {
  try {
    const stats = generateStats();
    res.json({ success: true, stats });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get('/api/matches/:id/commentary', (req, res) => {
  try {
    const commentary = generateCommentary();
    res.json({ success: true, commentary });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get('/api/standings', (req, res) => {
  const teams = ['الأهلي', 'الزمالك', 'بيراميدز', 'المصري', 'الاتحاد', 'الإسماعيلي', 'سموحة', 'إنبي', 'الجونة', 'البنك الأهلي', 'فاركو', 'سيراميكا كليوباترا', 'طلائع الجيش', 'زد', 'مودرن سبورت', 'الداخلية', 'بلدية المحلة', 'حرس الحدود'];
  const standings = teams.map((name, i) => ({
    rank: i + 1,
    team: { name, logo: '' },
    points: 50 - i * 2 + Math.floor(Math.random() * 5),
    goalsDiff: 25 - i * 2,
    played: 20,
    wins: 12 - Math.floor(i * 0.6),
    draws: 5 - Math.floor(i * 0.2),
    losses: 3 + Math.floor(i * 0.4),
    goalsFor: 35 - i * 2,
    goalsAgainst: 10 + i,
  }));

  res.json({ success: true, standings });
});

app.get('/api/search', async (req, res) => {
  try {
    const q = req.query.q || '';
    if (!q) return res.json({ success: true, results: ['اكتب اسم الفريق أو المباراة'] });
    const results = await searchMatches(q);
    res.json({ success: true, results, query: q });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get('/api/leagues', (req, res) => {
  const leagues = [
    { id: 1, name: 'الدوري المصري', logo: '' },
    { id: 2, name: 'الدوري الإنجليزي', logo: '' },
    { id: 3, name: 'الدوري الإسباني', logo: '' },
    { id: 4, name: 'دوري أبطال أوروبا', logo: '' },
    { id: 5, name: 'الدوري السعودي', logo: '' },
    { id: 6, name: 'الدوري الإيطالي', logo: '' },
    { id: 7, name: 'الدوري الألماني', logo: '' },
    { id: 8, name: 'الدوري الفرنسي', logo: '' },
  ];
  res.json({ success: true, leagues });
});

app.listen(PORT, () => {
  console.log(`
═══════════════════════════════════════
  🏆 Kora Scraper Server 🏆
  ───────────────────────────
  ✓ يعمل على: http://localhost:${PORT}
  ✓ المباريات: http://localhost:${PORT}/api/matches/today
  ✓ الترتيب:   http://localhost:${PORT}/api/standings
  ✓ تجربة:     افتح الرابط في المتصفح
═══════════════════════════════════════
  `);
});
