const axios = require('axios');
const cheerio = require('cheerio');

const CACHE = { matchCache: [], standingsCache: [], lastFetch: null };
const CACHE_TTL = 2 * 60 * 1000;

async function fetchWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await axios.get(url, {
        timeout: 10000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'ar,en;q=0.9',
        },
      });
      if (res.status === 200) return res.data;
    } catch (e) {
      if (i === retries - 1) throw e;
    }
  }
  return null;
}

function parseWorldFootballNet(html) {
  const $ = cheerio.load(html);
  const matches = [];

  $('table.standard_tabelle tbody tr').each((_, row) => {
    const cols = $(row).find('td');
    if (cols.length < 6) return;

    const homeTeam = $(cols[2]).text().trim();
    const awayTeam = $(cols[4]).text().trim();
    const scoreText = $(cols[3]).text().trim();
    const statusText = $(cols[1]).text().trim();

    let homeScore = null, awayScore = null, status = 'NS';
    if (scoreText.includes(':')) {
      const parts = scoreText.split(':');
      homeScore = parseInt(parts[0]);
      awayScore = parseInt(parts[1]);
      status = 'FT';
    } else if (scoreText.includes('-') && !scoreText.includes(':')) {
      // no score yet
    }

    matches.push({
      id: Math.floor(Math.random() * 100000),
      homeTeam: { name: homeTeam, logo: '' },
      awayTeam: { name: awayTeam, logo: '' },
      homeScore,
      awayScore,
      status,
      date: new Date().toISOString(),
      league: { name: 'الدوري', logo: '' },
    });
  });

  return matches;
}

function parseKooora(html) {
  const $ = cheerio.load(html);
  const matches = [];

  $('.match-box, .match-item, .match-card').each((_, el) => {
    const home = $(el).find('.home-team, .team-home').text().trim();
    const away = $(el).find('.away-team, .team-away').text().trim();
    const score = $(el).find('.score, .result').text().trim();

    if (!home && !away) return;

    let homeScore = null, awayScore = null, status = 'NS';
    if (score.includes('-') || score.includes(':')) {
      const parts = score.split(/[-:]/).map(s => parseInt(s.trim()));
      if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        homeScore = parts[0];
        awayScore = parts[1];
        status = 'FT';
      }
    }

    matches.push({
      id: Math.floor(Math.random() * 100000),
      homeTeam: { name: home, logo: '' },
      awayTeam: { name: away, logo: '' },
      homeScore,
      awayScore,
      status,
      date: new Date().toISOString(),
      league: { name: 'مباراة', logo: '' },
    });
  });

  return matches;
}

const SOURCES = [
  {
    name: 'worldfootball',
    url: 'https://www.worldfootball.net/schedule/',
    parser: parseWorldFootballNet,
  },
  {
    name: 'kooora',
    url: 'https://www.kooora.com/',
    parser: parseKooora,
  },
];

async function scrapeMatches() {
  if (CACHE.matchCache.length > 0 && Date.now() - CACHE.lastFetch < CACHE_TTL) {
    return CACHE.matchCache;
  }

  for (const source of SOURCES) {
    try {
      const html = await fetchWithRetry(source.url);
      if (html) {
        const matches = source.parser(html);
        if (matches.length > 0) {
          CACHE.matchCache = matches;
          CACHE.lastFetch = Date.now();
          return matches;
        }
      }
    } catch (e) {
      console.log(`[${source.name}] فشل: ${e.message}`);
    }
  }

  return getMockMatches();
}

function getMockMatches() {
  const now = new Date();
  const mockData = [
    { home: 'الأهلي', away: 'الزمالك', ht: 2, at: 1, status: '2H', elapsed: '78', league: 'الدوري المصري' },
    { home: 'ريال مدريد', away: 'برشلونة', ht: null, at: null, status: 'NS', league: 'الدوري الإسباني' },
    { home: 'ليفربول', away: 'مانشستر سيتي', ht: 1, at: 1, status: 'FT', league: 'الدوري الإنجليزي' },
    { home: 'بايرن ميونخ', away: 'دورتموند', ht: 3, at: 0, status: 'FT', league: 'الدوري الألماني' },
    { home: 'باريس سان جيرمان', away: 'مارسيليا', ht: 2, at: 0, status: '1H', elapsed: '32', league: 'الدوري الفرنسي' },
    { home: 'يوفنتوس', away: 'ميلان', ht: null, at: null, status: 'NS', league: 'الدوري الإيطالي' },
    { home: 'الهلال', away: 'النصر', ht: 1, at: 2, status: 'HT', elapsed: '45', league: 'الدوري السعودي' },
    { home: 'تشيلسي', away: 'أرسنال', ht: 2, at: 2, status: 'FT', league: 'الدوري الإنجليزي' },
  ];

  return mockData.map((m, i) => ({
    id: 1000 + i,
    homeTeam: { name: m.home, logo: `https://media.api-sports.io/football/teams/${100 + i}.png` },
    awayTeam: { name: m.away, logo: `https://media.api-sports.io/football/teams/${200 + i}.png` },
    homeScore: m.ht,
    awayScore: m.at,
    status: m.status,
    elapsed: m.elapsed || null,
    date: new Date(now.getTime() + i * 3600000).toISOString(),
    venue: 'استاد دولي',
    league: { id: 100 + i, name: m.league, logo: '' },
  }));
}

function generateMatchEvents(matchId) {
  const events = [];
  const times = [12, 25, 38, 46, 67, 78, 85];
  const types = ['Goal', 'Card', 'Goal', 'subst', 'Goal', 'Card', 'subst'];
  const details = ['Normal Goal', 'Yellow Card', 'Normal Goal', 'Substitution', 'Penalty', 'Red Card', 'Substitution'];
  const players = ['محمد صلاح', 'فابينيو', 'كيليان مبابي', 'لاعب', 'محمد صلاح', 'فان دايك', 'لاعب'];

  return times.map((t, i) => ({
    id: i + 1,
    type: types[i],
    detail: details[i],
    time: t,
    playerName: players[i],
    comments: '',
  }));
}

function generateLineups() {
  const formations = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2'];
  const f = formations[Math.floor(Math.random() * formations.length)];

  return [
    {
      team: { name: 'الفريق المضيف', logo: '' },
      formation: f,
      startingXI: [
        { player: { name: 'حارس', number: 1, position: 'حارس' } },
        { player: { name: 'ظهير أيمن', number: 2, position: 'مدافع' } },
        { player: { name: 'مدافع 1', number: 4, position: 'مدافع' } },
        { player: { name: 'مدافع 2', number: 5, position: 'مدافع' } },
        { player: { name: 'ظهير أيسر', number: 3, position: 'مدافع' } },
        { player: { name: 'وسط 1', number: 6, position: 'وسط' } },
        { player: { name: 'وسط 2', number: 8, position: 'وسط' } },
        { player: { name: 'وسط 3', number: 10, position: 'وسط' } },
        { player: { name: 'جناح أيمن', number: 7, position: 'هجوم' } },
        { player: { name: 'مهاجم', number: 9, position: 'هجوم' } },
        { player: { name: 'جناح أيسر', number: 11, position: 'هجوم' } },
      ],
      substitutes: [
        { player: { name: 'حارس احتياط', number: 12, position: 'حارس' } },
        { player: { name: 'مهاجم احتياط', number: 18, position: 'هجوم' } },
      ],
    },
    {
      team: { name: 'الفريق الضيف', logo: '' },
      formation: '4-3-3',
      startingXI: [
        { player: { name: 'حارس ضيف', number: 1, position: 'حارس' } },
        { player: { name: 'ظهير أيمن ضيف', number: 2, position: 'مدافع' } },
        { player: { name: 'مدافع ضيف 1', number: 4, position: 'مدافع' } },
        { player: { name: 'مدافع ضيف 2', number: 5, position: 'مدافع' } },
        { player: { name: 'ظهير أيسر ضيف', number: 3, position: 'مدافع' } },
        { player: { name: 'وسط ضيف 1', number: 6, position: 'وسط' } },
        { player: { name: 'وسط ضيف 2', number: 8, position: 'وسط' } },
        { player: { name: 'وسط ضيف 3', number: 10, position: 'وسط' } },
        { player: { name: 'جناح ضيف', number: 7, position: 'هجوم' } },
        { player: { name: 'مهاجم ضيف', number: 9, position: 'هجوم' } },
        { player: { name: 'جناح ضيف 2', number: 11, position: 'هجوم' } },
      ],
      substitutes: [
        { player: { name: 'حارس احتياط ضيف', number: 12, position: 'حارس' } },
        { player: { name: 'مهاجم احتياط ضيف', number: 19, position: 'هجوم' } },
      ],
    },
  ];
}

function generateStats() {
  return {
    home: {
      possession: Math.floor(Math.random() * 30) + 35,
      totalShots: Math.floor(Math.random() * 15) + 5,
      shotsOnGoal: Math.floor(Math.random() * 6) + 2,
      fouls: Math.floor(Math.random() * 10) + 5,
      corners: Math.floor(Math.random() * 8) + 1,
      yellowCards: Math.floor(Math.random() * 4),
      redCards: Math.floor(Math.random() * 1),
      saves: Math.floor(Math.random() * 5) + 1,
      passes: Math.floor(Math.random() * 200) + 300,
      passAccuracy: Math.floor(Math.random() * 15) + 75,
    },
    away: {
      possession: Math.floor(Math.random() * 20) + 40,
      totalShots: Math.floor(Math.random() * 12) + 3,
      shotsOnGoal: Math.floor(Math.random() * 5) + 1,
      fouls: Math.floor(Math.random() * 12) + 6,
      corners: Math.floor(Math.random() * 6) + 1,
      yellowCards: Math.floor(Math.random() * 5),
      redCards: Math.floor(Math.random() * 1),
      saves: Math.floor(Math.random() * 6) + 2,
      passes: Math.floor(Math.random() * 180) + 250,
      passAccuracy: Math.floor(Math.random() * 20) + 70,
    },
  };
}

function generateCommentary() {
  const lines = [
    'انطلاق المباراة!',
    'استحواذ جيد من الفريق المضيف',
    'تسديدة قوية تصدى لها الحارس',
    'ركلة ركنية للفريق الضيف',
    'هدف! تسجيل رائع!',
    'بطاقة صفراء للاعب رقم 4',
    'تبديل للفريق المضيف',
    'هجمة خطيرة مرت بسلام',
    'ربع ساعة على النهاية',
    'صافرة النهاية! المباراة انتهت',
  ];
  return lines;
}

async function searchWorldFootballNet(query) {
  const url = `https://www.worldfootball.net/search/?q=${encodeURIComponent(query)}`;
  try {
    const html = await fetchWithRetry(url);
    if (!html) return null;
    const $ = cheerio.load(html);
    const matches = [];

    $('table.standard_tabelle tbody tr').each((_, row) => {
      const cells = $(row).find('td');
      if (cells.length >= 5) {
        const home = $(cells[1]).text().trim();
        const away = $(cells[3]).text().trim();
        const score = $(cells[2]).text().trim();
        const date = $(cells[0]).text().trim();
        if (home && away) {
          matches.push({ date, home, score, away, source: 'worldfootball.net' });
        }
      }
    });

    if (matches.length > 0) {
      return matches.map(m => `${m.date} | ${m.home} ${m.score || 'vs'} ${m.away}`);
    }
    return null;
  } catch (e) {
    return null;
  }
}

async function searchKooora(query) {
  const url = `https://www.kooora.com/?s=${encodeURIComponent(query + ' مباراة')}`;
  try {
    const html = await fetchWithRetry(url);
    if (!html) return null;
    const $ = cheerio.load(html);
    const results = [];

    $('a[href*="match"]').each((_, el) => {
      const text = $(el).text().trim();
      if (text.length > 10 && !results.includes(text)) {
        results.push(text.substring(0, 150));
      }
    });

    return results.length > 0 ? results.slice(0, 8) : null;
  } catch (e) {
    return null;
  }
}

function searchMockMatches(query) {
  const q = query.toLowerCase();
  const all = getMockMatches();
  return all
    .filter(m => m.homeTeam && m.homeTeam.name && m.awayTeam && m.awayTeam.name &&
      (m.homeTeam.name.toLowerCase().includes(q) || m.awayTeam.name.toLowerCase().includes(q) ||
       (m.league && m.league.name && m.league.name.toLowerCase().includes(q))))
    .map(m => `${m.date.split('T')[0]} | ${m.homeTeam.name} ${m.homeScore ?? ''} vs ${m.awayTeam.name} ${m.awayScore ?? ''} - ${m.league?.name || ''}`);
}

async function searchMatches(query) {
  console.log('[search] query:', query);
  if (!query || query.trim() === '') return ['اكتب اسم الفريق أو المباراة'];

  const results = [];

  const mockResults = searchMockMatches(query);
  console.log('[search] mockResults:', mockResults);
  results.push(...mockResults);

  try {
    const wfResults = await searchWorldFootballNet(query);
    if (wfResults) results.push(...wfResults);
  } catch (e) {}

  try {
    const koooraResults = await searchKooora(query);
    if (koooraResults) results.push(...koooraResults);
  } catch (e) {}

  if (results.length === 0) {
    const url = `https://www.google.com/search?q=${encodeURIComponent(query + ' مباراة نتيجة')}&hl=ar`;
    try {
      const html = await fetchWithRetry(url);
      if (html) {
        const $ = cheerio.load(html);
        $('div[role="heading"], span:contains("ـ"), div:contains("نتيجة")').each((_, el) => {
          const text = $(el).text().trim();
          if (text.length > 10 && text.length < 300) {
            results.push(text.substring(0, 200));
          }
        });
      }
    } catch (e) {}
  }

  return results.length > 0
    ? [...new Set(results)].slice(0, 15)
    : ['لم يتم العثور على نتائج للبحث: ' + query + '. جرب اسماً آخر.'];
}

module.exports = { scrapeMatches, generateMatchEvents, generateLineups, generateStats, generateCommentary, getMockMatches, searchMatches };
