// Transparent keyword classifier (English + Kannada). Intentionally simple and auditable:
// every rule is visible here so contributors can fix mis-categorisations with a one-line PR.

export const CATEGORIES = [
  { id: 'civic', en: 'Civic', kn: 'ನಗರ/ಪಟ್ಟಣ', icon: 'business' },
  { id: 'weather', en: 'Weather', kn: 'ಹವಾಮಾನ', icon: 'rainy' },
  { id: 'politics', en: 'Politics', kn: 'ರಾಜಕೀಯ', icon: 'megaphone' },
  { id: 'crime', en: 'Crime & Safety', kn: 'ಅಪರಾಧ', icon: 'shield-checkmark' },
  { id: 'agri', en: 'Agriculture', kn: 'ಕೃಷಿ', icon: 'leaf' },
  { id: 'education', en: 'Education', kn: 'ಶಿಕ್ಷಣ', icon: 'school' },
  { id: 'business', en: 'Business', kn: 'ವಾಣಿಜ್ಯ', icon: 'trending-up' },
  { id: 'sports', en: 'Sports', kn: 'ಕ್ರೀಡೆ', icon: 'trophy' },
  { id: 'cinema', en: 'Cinema', kn: 'ಸಿನೆಮಾ', icon: 'film' },
  { id: 'tech', en: 'Tech', kn: 'ತಂತ್ರಜ್ಞಾನ', icon: 'hardware-chip' },
  { id: 'health', en: 'Health', kn: 'ಆರೋಗ್ಯ', icon: 'medkit' },
];
export const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));

// Latin entries are stems matched at a word start ("flood" matches "flooded"); Kannada entries are substrings.
const RULES = {
  civic: ['road', 'pothole', 'traffic', 'metro', 'bus ', 'bmtc', 'ksrtc', 'water supply', 'drinking water', 'power cut', 'electricity', 'bescom', 'hescom', 'garbage', 'waste', 'municipal', 'corporation', 'bbmp', 'civic', 'footpath', 'drain', 'flyover', 'railway', 'airport', 'bridge', 'pourakarmika', 'ration',
    'ರಸ್ತೆ', 'ಗುಂಡಿ', 'ಸಂಚಾರ', 'ಮೆಟ್ರೋ', 'ಬಸ್', 'ಕುಡಿಯುವ ನೀರು', 'ವಿದ್ಯುತ್', 'ಕಸ', 'ಪಾಲಿಕೆ', 'ಪುರಸಭೆ', 'ನಗರಸಭೆ', 'ಒಳಚರಂಡಿ', 'ರೈಲು', 'ವಿಮಾನ ನಿಲ್ದಾಣ', 'ಸೇತುವೆ'],
  weather: ['rain', 'weather', 'monsoon', 'flood', 'cyclone', 'heatwave', 'imd', 'temperature', 'storm', 'landslide', 'drought', 'cold wave', 'fog', 'orange alert', 'yellow alert', 'red alert',
    'ಮಳೆ', 'ಹವಾಮಾನ', 'ಪ್ರವಾಹ', 'ಚಂಡಮಾರುತ', 'ಬಿಸಿಲು', 'ತಾಪಮಾನ', 'ಭೂಕುಸಿತ', 'ಬರ ', 'ಚಳಿ', 'ಮುನ್ಸೂಚನೆ'],
  politics: ['minister', 'chief minister', 'cm ', 'mla', 'mlc', 'bjp', 'congress', 'jd(s)', 'jds', 'election', 'by-poll', 'bypoll', 'assembly', 'legislat', 'cabinet', 'party', 'siddaramaiah', 'shivakumar', 'opposition', 'lok sabha', 'rajya sabha', 'poll ', 'mp ', 'governor', 'vidhana',
    'ಸಚಿವ', 'ಮುಖ್ಯಮಂತ್ರಿ', 'ಶಾಸಕ', 'ಬಿಜೆಪಿ', 'ಕಾಂಗ್ರೆಸ್', 'ಜೆಡಿಎಸ್', 'ಚುನಾವಣೆ', 'ವಿಧಾನಸಭೆ', 'ವಿಧಾನ ಸೌಧ', 'ಸಂಪುಟ', 'ರಾಜಕೀಯ', 'ಸಂಸದ', 'ರಾಜ್ಯಪಾಲ', 'ಉಪಚುನಾವಣೆ'],
  crime: ['murder', 'arrest', 'police', 'theft', 'robbery', 'accident', 'killed', 'dead', 'death', 'fraud', 'scam', 'cyber', 'assault', 'rape', 'fir ', 'crime', 'seized', 'smuggl', 'drug', 'ganja', 'court', 'sentenced', 'bail', 'stabbed', 'suicide', 'fire broke', 'blaze',
    'ಕೊಲೆ', 'ಬಂಧನ', 'ಪೊಲೀಸ್', 'ಕಳ್ಳತನ', 'ದರೋಡೆ', 'ಅಪಘಾತ', 'ಸಾವು', 'ಮೃತ', 'ವಂಚನೆ', 'ಸೈಬರ್', 'ಅತ್ಯಾಚಾರ', 'ಎಫ್‌ಐಆರ್', 'ಅಪರಾಧ', 'ಜಪ್ತಿ', 'ಗಾಂಜಾ', 'ನ್ಯಾಯಾಲಯ', 'ಆತ್ಮಹತ್ಯೆ', 'ಬೆಂಕಿ'],
  agri: ['farmer', 'agricultur', 'crop', 'apmc', 'paddy', 'sugarcane', 'ragi', 'arecanut', 'coffee grower', 'msp', 'irrigation', 'kisan', 'harvest', 'fertili', 'horticulture', 'tur dal', 'maize', 'cotton', 'mango', 'milk price', 'krishna river', 'cauvery', 'tungabhadra', 'dam level',
    'ರೈತ', 'ಕೃಷಿ', 'ಬೆಳೆ', 'ಎಪಿಎಂಸಿ', 'ಭತ್ತ', 'ಕಬ್ಬು', 'ರಾಗಿ', 'ಅಡಿಕೆ', 'ನೀರಾವರಿ', 'ಕೊಯ್ಲು', 'ಗೊಬ್ಬರ', 'ತೋಟಗಾರಿಕೆ', 'ಹತ್ತಿ', 'ಕಾವೇರಿ', 'ತುಂಗಭದ್ರಾ', 'ಜಲಾಶಯ', 'ಬೆಂಬಲ ಬೆಲೆ'],
  education: ['school', 'college', 'university', 'student', 'exam', 'result', 'sslc', 'puc', 'neet', 'cet', 'admission', 'teacher', 'scholarship', 'education', 'vtu', 'iit', 'iisc', 'campus', 'recruitment', 'hall ticket',
    'ಶಾಲೆ', 'ಕಾಲೇಜು', 'ವಿಶ್ವವಿದ್ಯಾಲಯ', 'ವಿದ್ಯಾರ್ಥಿ', 'ಪರೀಕ್ಷೆ', 'ಫಲಿತಾಂಶ', 'ಎಸ್‌ಎಸ್‌ಎಲ್‌ಸಿ', 'ಪಿಯುಸಿ', 'ಪ್ರವೇಶ', 'ಶಿಕ್ಷಕ', 'ವಿದ್ಯಾರ್ಥಿವೇತನ', 'ಶಿಕ್ಷಣ', 'ನೇಮಕಾತಿ'],
  business: ['business', 'market', 'sensex', 'nifty', 'stock', 'share price', 'gold price', 'silver price', 'rupee', 'bank', 'rbi', 'gst', 'startup', 'invest', 'economy', 'profit', 'revenue', 'ipo', 'inflation', 'petrol price', 'diesel price', 'industry', 'budget', 'tax',
    'ವಾಣಿಜ್ಯ', 'ಮಾರುಕಟ್ಟೆ', 'ಷೇರು', 'ಚಿನ್ನದ ದರ', 'ಬೆಳ್ಳಿ', 'ರೂಪಾಯಿ', 'ಬ್ಯಾಂಕ್', 'ಹೂಡಿಕೆ', 'ಆರ್ಥಿಕ', 'ಬಜೆಟ್', 'ಬೆಲೆ ಏರಿಕೆ', 'ತೆರಿಗೆ', 'ಉದ್ಯಮ', 'ಪೆಟ್ರೋಲ್'],
  sports: ['cricket', 'ipl', 'kabaddi', 'football', 'hockey', 'tennis', 'badminton', 'olympic', 'match', 'tournament', 't20', 'odi', 'wicket', 'rcb', 'athlete', 'medal', 'league', 'champion', 'world cup', 'kohli', 'rohit', 'wpl', 'isl ', 'chess',
    'ಕ್ರೀಡೆ', 'ಕ್ರಿಕೆಟ್', 'ಐಪಿಎಲ್', 'ಕಬಡ್ಡಿ', 'ಫುಟ್ಬಾಲ್', 'ಹಾಕಿ', 'ಟೆನಿಸ್', 'ಟೆನ್ನಿಸ್', 'ಬ್ಯಾಡ್ಮಿಂಟನ್', 'ಒಲಿಂಪಿಕ್', 'ಪಂದ್ಯ', 'ವಿಕೆಟ್', 'ಪದಕ', 'ವಿಶ್ವಕಪ್', 'ಆರ್‌ಸಿಬಿ', 'ಕೊಹ್ಲಿ', 'ರೋಹಿತ್'],
  cinema: ['cinema', 'movie', 'film', 'sandalwood', 'bollywood', 'actor', 'actress', 'trailer', 'box office', 'ott', 'bigg boss', 'director', 'kannada film', 'release date', 'teaser', 'song launch', 'serial',
    'ಸಿನಿಮಾ', 'ಚಿತ್ರ ', 'ನಟ', 'ನಟಿ', 'ಬಿಗ್ ಬಾಸ್', 'ಟ್ರೇಲರ್', 'ಸ್ಯಾಂಡಲ್‌ವುಡ್', 'ಬಾಲಿವುಡ್', 'ನಿರ್ದೇಶಕ', 'ಬಿಡುಗಡೆ', 'ಟೀಸರ್', 'ಧಾರಾವಾಹಿ'],
  tech: ['technology', 'smartphone', 'iphone', 'android', 'whatsapp', 'google', 'artificial intelligence', ' ai ', 'chatgpt', 'software', 'app ', 'startup', 'isro', 'chandrayaan', 'gaganyaan', 'cyber', 'laptop', 'gadget', 'semiconductor', 'robot', 'internet', '5g', 'satellite',
    'ತಂತ್ರಜ್ಞಾನ', 'ಸ್ಮಾರ್ಟ್‌ಫೋನ್', 'ಮೊಬೈಲ್', 'ವಾಟ್ಸಾಪ್', 'ಗೂಗಲ್', 'ಎಐ', 'ಇಸ್ರೋ', 'ಚಂದ್ರಯಾನ', 'ಇಂಟರ್ನೆಟ್', 'ಆ್ಯಪ್', 'ಉಪಗ್ರಹ'],
  health: ['health', 'hospital', 'doctor', 'dengue', 'covid', 'vaccine', 'cancer', 'diabetes', 'medical', 'medicine', 'patient', 'surgery', 'aiims', 'nimhans', 'malaria', 'fever', 'heart attack', 'nutrition', 'yoga', 'epidemic', 'outbreak',
    'ಆರೋಗ್ಯ', 'ಆಸ್ಪತ್ರೆ', 'ವೈದ್ಯ', 'ಡೆಂಗ್ಯೂ', 'ಕೊರೊನಾ', 'ಲಸಿಕೆ', 'ಕ್ಯಾನ್ಸರ್', 'ಮಧುಮೇಹ', 'ಔಷಧ', 'ರೋಗಿ', 'ಶಸ್ತ್ರಚಿಕಿತ್ಸೆ', 'ಜ್ವರ', 'ಹೃದಯಾಘಾತ', 'ಯೋಗ'],
};

const isKn = (s) => /[\u0C80-\u0CFF]/.test(s);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const COMPILED = Object.entries(RULES).map(([id, list]) => {
  const latin = list.filter((k) => !isKn(k)).map((k) => `(?<![\\p{L}\\p{N}])${esc(k.trim())}${k.endsWith(' ') ? '(?![\\p{L}])' : ''}`);
  const kn = list.filter(isKn);
  return { id, re: latin.length ? new RegExp(latin.join('|'), 'giu') : null, kn };
});

function score(text, { re, kn }) {
  let n = 0;
  if (re) { const m = text.match(re); n += m ? m.length : 0; }
  for (const k of kn) if (text.includes(k)) n++;
  return n;
}

/**
 * @returns {string} a category id, or 'general' when nothing matches confidently.
 * Title matches count double; ties resolve in CATEGORIES order (civic before politics, etc.).
 */
export function classify(title, summary = '') {
  let best = 'general', bestScore = 0;
  for (const c of COMPILED) {
    const s = score(title || '', c) * 2 + score(summary || '', c);
    if (s > bestScore) { best = c.id; bestScore = s; }
  }
  return bestScore >= 2 ? best : 'general';
}
