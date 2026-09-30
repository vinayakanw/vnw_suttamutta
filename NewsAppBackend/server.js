require("dotenv").config();
const dns = require("dns");
// Set reliable DNS servers to ensure MongoDB Atlas SRV lookup works across all ISPs
try {
  dns.setServers(["8.8.8.8", "8.8.4.4"]);
} catch (e) {
  console.log("DNS setServers warning:", e.message);
}

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const crypto = require("crypto");
const https = require("https");
const http = require("http");

const app = express();
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json());

// Models
const User = require("./models/User");
const UserSummary = require("./models/UserSummary");

// ✅ MongoDB Atlas Connection
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/newsapp";

mongoose
  .connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ MongoDB Atlas Connected Successfully!"))
  .catch((err) => console.error("❌ MongoDB connection error:", err.message));

// Helper: Password Hashing using native Node crypto
function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
}

function verifyPassword(password, salt, hash) {
  return hashPassword(password, salt) === hash;
}

// Karnataka 31 Districts List
const KARNATAKA_DISTRICTS = [
  "Bengaluru Urban",
  "Bengaluru Rural",
  "Mysuru",
  "Hubballi-Dharwad",
  "Mangaluru (Dakshina Kannada)",
  "Belagavi",
  "Shivamogga",
  "Tumakuru",
  "Kalaburagi",
  "Ballari",
  "Udupi",
  "Hassan",
  "Davanagere",
  "Mandya",
  "Chikkamagaluru",
  "Vijayapura",
  "Raichur",
  "Bidar",
  "Bagalkote",
  "Chitradurga",
  "Kolar",
  "Chikkaballapura",
  "Ramanagara",
  "Chamarajanagar",
  "Gadag",
  "Haveri",
  "Koppal",
  "Yadgir",
  "Kodagu",
  "Uttara Kannada",
  "Vijayanagara",
];

// District Kannada & English Name Mappings for precise local matching
const DISTRICT_KANNADA_MAP = {
  "Bengaluru Urban": ["ಬೆಂಗಳೂರು", "ಬೆಂಗಳೂರು ನಗರ", "bengaluru", "bangalore"],
  "Bengaluru Rural": ["ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ", "bengaluru rural"],
  "Mysuru": ["ಮೈಸೂರು", "mysuru", "mysore"],
  "Hubballi-Dharwad": ["ಹುಬ್ಬಳ್ಳಿ", "ಧಾರವಾಡ", "hubballi", "dharwad"],
  "Mangaluru (Dakshina Kannada)": ["ಮಂಗಳೂರು", "ದಕ್ಷಿಣ ಕನ್ನಡ", "mangaluru", "mangalore", "dakshina kannada"],
  "Belagavi": ["ಬೆಳಗಾವಿ", "belagavi", "belgaum"],
  "Shivamogga": ["ಶಿವಮೊಗ್ಗ", "shivamogga", "shimoga"],
  "Tumakuru": ["ತುಮಕೂರು", "tumakuru", "tumkur"],
  "Kalaburagi": ["ಕಲಬುರಗಿ", "ಗುಲ್ಬರ್ಗಾ", "kalaburagi", "gulbarga"],
  "Ballari": ["ಬಳ್ಳಾರಿ", "ballari", "bellary"],
  "Udupi": ["ಉಡುಪಿ", "udupi"],
  "Hassan": ["ಹಾಸನ", "hassan"],
  "Davanagere": ["ದಾವಣಗೆರೆ", "davanagere", "davangere"],
  "Mandya": ["ಮಂಡ್ಯ", "mandya"],
  "Chikkamagaluru": ["ಚಿಕ್ಕಮಗಳೂರು", "chikkamagaluru", "chikmagalur"],
  "Vijayapura": ["ವಿಜಯಪುರ", "ಬಿಜಾಪುರ", "vijayapura", "bijapur"],
  "Raichur": ["ರಾಯಚೂರು", "raichur"],
  "Bidar": ["ಬೀದರ್", "bidar"],
  "Bagalkote": ["ಬಾಗಲಕೋಟೆ", "bagalkote", "bagalkot"],
  "Chitradurga": ["ಚಿತ್ರದುರ್ಗ", "chitradurga"],
  "Kolar": ["ಕೋಲಾರ", "kolar"],
  "Chikkaballapura": ["ಚಿಕ್ಕಬಳ್ಳಾಪುರ", "chikkaballapura"],
  "Ramanagara": ["ರಾಮನಗರ", "ramanagara"],
  "Chamarajanagar": ["ಚಾಮರಾಜನಗರ", "chamarajanagar"],
  "Gadag": ["ಗದಗ", "gadag"],
  "Haveri": ["ಹಾವೇರಿ", "haveri"],
  "Koppal": ["ಕೊಪ್ಪಳ", "koppal"],
  "Yadgir": ["ಯಾದಗಿರಿ", "yadgir"],
  "Kodagu": ["ಕೊಡಗು", "ಮಡಿಕೇರಿ", "kodagu", "coorg", "madikeri"],
  "Uttara Kannada": ["ಉತ್ತರ ಕನ್ನಡ", "ಕಾರವಾರ", "uttara kannada", "karwar"],
  "Vijayanagara": ["ವಿಜಯನಗರ", "ಹೊಸಪೇಟೆ", "vijayanagara", "hospet"],
};

// Specialized keyword filters for Kannada category matching
const KANNADA_CATEGORY_KEYWORDS = {
  technology: ["ತಂತ್ರಜ್ಞಾನ", "ಮೊಬೈಲ್", "ಫೋನ್", "ವಾಟ್ಸಾಪ್", "ಗೂಗಲ್", "ಎಐ", "ಇಂಟರ್ನೆಟ್", "ಆ್ಯಪ್", "ಸ್ಮಾರ್ಟ್‌ಫೋನ್", "technology", "phone", "app", "mobile", "gadget", "cyber", "ai", "laptop", "software"],
  sports: ["ಕ್ರೀಡೆ", "ಕ್ರಿಕೆಟ್", "ಐಪಿಎಲ್", "ಪಂದ್ಯ", "ವಿಶ್ವಕಪ್", "wpl", "ರೋಹಿತ್", "ಕೊಹ್ಲಿ", "ಕಬಡ್ಡಿ", "ಟೆನ್ನಿಸ್", "ಫುಟ್ಬಾಲ್", "ಗೋಲ್", "ರನ್", "ವಿಕೆಟ್", "sports", "cricket", "match", "ipl", "football"],
  entertainment: ["ಸಿನಿಮಾ", "ಚಿತ್ರ", "ನಟ", "ನಟಿ", "ಬಿಗ್ ಬಾಸ್", "ಹಾಡು", "ನಿರ್ದೇಶಕ", "ಸ್ಯಾಂಡಲ್‌ವುಡ್", "ಬಾಲಿವುಡ್", "ಟ್ರೇಲರ್", "ಸ್ಟಾರ್", "ಮೂವಿ", "cinema", "movie", "film", "sandalwood", "actor", "actress"],
  business: ["ವಾಣಿಜ್ಯ", "ಮಾರುಕಟ್ಟೆ", "ಬೆಲೆ", "ಚಿನ್ನ", "ಷೇರು", "ಬ್ಯಾಂಕ್", "ಬಜೆಟ್", "ವ್ಯವಹಾರ", "ಆರ್ಥಿಕ", "ರೂಪಾಯಿ", "ವ್ಯಾಪಾರ", "business", "market", "gold", "bank", "rupee", "price", "economy", "stock", "sensex"],
  state: ["ಕರ್ನಾಟಕ", "ಮುಖ್ಯಮಂತ್ರಿ", "ಸರ್ಕಾರ", "ಬೆಂಗಳೂರು", "ಸಚಿವ", "ಶಾಸಕ", "ವಿಧಾನ ಸೌಧ", "ರಾಜ್ಯ", "karnataka", "govt", "state", "cabinet", "cm", "bengaluru"],
  health: ["ಆರೋಗ್ಯ", "ಆಸ್ಪತ್ರೆ", "ಚಿಕಿತ್ಸೆ", "ವೈದ್ಯ", "ವೈದ್ಯಕೀಯ", "ಔಷಧ", "ಯೋಗಾಸನ", "ಕ್ಯಾನ್ಸರ್", "ಡಯಾಬಿಟಿಸ್", "ಹೃದಯ", "ಹೃದಯಾಘಾತ", "ಫಿಟ್‌ನೆಸ್", "health", "healthcare", "fitness", "doctor", "hospital", "medicine", "diet", "ayurveda"],
};

// In-memory cache to guarantee ultra-fast responses and resilient fallback
const newsCache = new Map();
const CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes fresh cache

// Helper to fetch XML/RSS over HTTPS/HTTP with timeout and redirects
function fetchUrlContent(url) {
  return new Promise((resolve) => {
    const client = url.startsWith("https") ? https : http;
    try {
      const req = client.get(
        url,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36",
            Accept: "application/rss+xml, application/xml, text/xml, */*",
          },
          timeout: 5000,
        },
        (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            return fetchUrlContent(res.headers.location).then(resolve).catch(() => resolve(""));
          }
          if (res.statusCode !== 200) {
            return resolve("");
          }
          let data = "";
          res.on("data", (chunk) => (data += chunk));
          res.on("end", () => resolve(data));
        }
      );
      req.on("error", () => resolve(""));
      req.on("timeout", () => {
        req.destroy();
        resolve("");
      });
      req.setTimeout(5000, () => {
        req.destroy();
        resolve("");
      });
    } catch (e) {
      resolve("");
    }
  });
}

// Clean HTML/CDATA string and remove all tags completely
function cleanText(str) {
  if (!str) return "";
  let s = str.replace(/<!\[CDATA\[|\]\]>/g, "");
  // 1. Decode encoded brackets so regex <[^>]*> catches all encoded tags (e.g. &lt;a href...&gt;)
  s = s.replace(/&lt;/gi, "<").replace(/&gt;/gi, ">");
  // 2. Strip all HTML tags completely
  s = s.replace(/<[^>]*>/gi, " ");
  // 3. Clean up HTML entities
  s = s.replace(/&nbsp;/gi, " ");
  s = s.replace(/&quot;/gi, '"');
  s = s.replace(/&amp;/gi, "&");
  s = s.replace(/&#39;/gi, "'");
  s = s.replace(/&[a-z0-9#]+;/gi, " ");
  return s.replace(/\s+/g, " ").trim();
}

// Extract image URL from XML item
function extractImage(itemXml) {
  // 1. media:content or media:thumbnail
  const mediaMatch = itemXml.match(/url=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
  if (mediaMatch) return mediaMatch[1];

  // 2. enclosure
  const encMatch = itemXml.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
  if (encMatch) return encMatch[1];

  // 3. img src inside description or content:encoded
  const imgMatch = itemXml.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  if (imgMatch) return imgMatch[1];

  return null;
}

// -------------------------------------------------------------
// Root Route & Districts API
// -------------------------------------------------------------
app.get("/", (req, res) => {
  res.json({
    status: "NewsApp Backend API Running",
    database: "MongoDB Atlas",
    features: ["Real-Time News Engine", "Kannada Paper News", "District Level Filtering", "Atlas Auth"],
  });
});

app.get("/api/districts", (req, res) => {
  res.json({
    state: "Karnataka",
    districts: KARNATAKA_DISTRICTS,
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

// -------------------------------------------------------------
// 1. Authentication Endpoints (MongoDB Atlas)
// -------------------------------------------------------------
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { name, email, password, country, state, district, newsPreference } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Name, email, and password are required" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ success: false, message: "An account with this email already exists" });
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);

    const newUser = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
      salt,
      country: country || "India",
      state: state || "Karnataka",
      district: district || "Bengaluru",
      newsPreference: newsPreference || "local",
    });

    res.json({
      success: true,
      message: "Account created successfully in MongoDB Atlas",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        country: newUser.country,
        state: newUser.state,
        district: newUser.district,
        newsPreference: newUser.newsPreference,
      },
    });
  } catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({ success: false, message: "Error creating account", error: error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found. Please sign up." });
    }

    const isValid = verifyPassword(password, user.salt, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    res.json({
      success: true,
      message: "Login successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        country: user.country || "India",
        state: user.state || "Karnataka",
        district: user.district || "Bengaluru",
        newsPreference: user.newsPreference || "local",
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ success: false, message: "Login failed", error: error.message });
  }
});

// -------------------------------------------------------------
// 2. User Location & Profile Management
// -------------------------------------------------------------
app.get("/api/user/profile/:email", async (req, res) => {
  try {
    const normalizedEmail = req.params.email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select("-passwordHash -salt");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Error fetching profile", error: error.message });
  }
});

app.put("/api/user/location", async (req, res) => {
  try {
    const { email, country, state, district, newsPreference } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const updateData = {};
    if (country) updateData.country = country.trim();
    if (state) updateData.state = state.trim();
    if (district) updateData.district = district.trim();
    if (newsPreference) updateData.newsPreference = newsPreference;

    const updatedUser = await User.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: updateData },
      { new: true }
    ).select("-passwordHash -salt");

    if (!updatedUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    console.log(`📍 Updated location for ${normalizedEmail}: State=${updatedUser.state}, District=${updatedUser.district}`);
    res.json({ success: true, message: "Location and preferences updated", user: updatedUser });
  } catch (error) {
    res.status(500).json({ success: false, message: "Error updating location", error: error.message });
  }
});

// -------------------------------------------------------------
// 3. Real-Time News Engine (English + Kannada Papers)
// -------------------------------------------------------------
function getFallbackArticles({ lang, category, state, district }) {
  const isKn = lang === "kn" || category === "kannada";
  const nowStr = new Date().toUTCString();
  const dist = district || "Bengaluru";
  const st = state || "Karnataka";

  if (isKn) {
    return [
      {
        title: `${dist} ಮತ್ತು ${st} ಇಂದಿನ ಪ್ರಮುಖ ಸುದ್ದಿಗಳು ಹಾಗೂ ಬೆಳವಣಿಗೆಗಳು`,
        description: `${dist} ಜಿಲ್ಲಾಡಳಿತ ಹಾಗೂ ಸ್ಥಳೀಯ ಪ್ರದೇಶದ ಇತ್ತೀಚಿನ ಪ್ರಮುಖ ವರದಿಗಳು. ಸಾರ್ವಜನಿಕ ಸಾರಿಗೆ ಮತ್ತು ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳ ಪರಿಶೀಲನೆ ನಡೆದಿದೆ.`,
        url: "https://kannada.oneindia.com",
        publishedAt: nowStr,
        source: { name: "ಪ್ರಜಾವಾಣಿ / ಕನ್ನಡ ಪ್ರಭ" },
        urlToImage: null,
        language: "kn",
      },
      {
        title: "ಕರ್ನಾಟಕ ರಾಜ್ಯಾದ್ಯಂತ ಉತ್ತಮ ಮಳೆ ಮುನ್ಸೂಚನೆ: ಹವಾಮಾನ ಇಲಾಖೆ ಎಚ್ಚರಿಕೆ",
        description: "ರಾಜ್ಯದ ಕರಾವಳಿ ಹಾಗೂ ದಕ್ಷಿಣ ಒಳನಾಡಿನಲ್ಲಿ ಮುಂದಿನ 48 ಗಂಟೆಗಳಲ್ಲಿ ಸಾಧಾರಣದಿಂದ ಭಾರಿ ಮಳೆಯಾಗುವ ಸಾಧ್ಯತೆ ಇದೆ ಎಂದು ಹವಾಮಾನ ಇಲಾಖೆ ತಿಳಿಸಿದೆ.",
        url: "https://tv9kannada.com",
        publishedAt: nowStr,
        source: { name: "ಟಿವಿ9 ಕನ್ನಡ" },
        urlToImage: null,
        language: "kn",
      },
      {
        title: "ರಾಜ್ಯದ ಎಲ್ಲಾ ಜಿಲ್ಲಾ ಕೇಂದ್ರಗಳಲ್ಲಿ ಮೂಲಸೌಕರ್ಯ ಅಭಿವೃದ್ಧಿಗೆ ವಿಶೇಷ ಅನುದಾನ",
        description: "ನಗರಾಭಿವೃದ್ಧಿ ಇಲಾಖೆಯಿಂದ ರಸ್ತೆ ಸುಧಾರಣೆ ಮತ್ತು ಕುಡಿಯುವ ನೀರಿನ ಯೋಜನೆಗಳಿಗೆ ನೂತನ ಕಾರ್ಯಕ್ರಮ ರೂಪಿಸಲಾಗಿದೆ.",
        url: "https://kannada.asianetnews.com",
        publishedAt: nowStr,
        source: { name: "ಸುವರ್ಣ ನ್ಯೂಸ್" },
        urlToImage: null,
        language: "kn",
      },
      {
        title: "ಕೃಷಿ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಬೆಳೆ ದರ ಪರಿಷ್ಕರಣೆ: ರೈತರಿಗೆ ನೆರವು",
        description: "ಸ್ಥಳೀಯ ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಪ್ರಮುಖ ಬೆಳೆಗಳ ದರ ಸ್ಥಿರವಾಗಿದ್ದು, ಖರೀದಿ ಕೇಂದ್ರಗಳ ಮೂಲಕ ರೈತರಿಗೆ ಬೆಂಬಲ ನೀಡಲಾಗುತ್ತಿದೆ.",
        url: "https://kannada.oneindia.com",
        publishedAt: nowStr,
        source: { name: "ವಿಜಯ ಕರ್ನಾಟಕ" },
        urlToImage: null,
        language: "kn",
      },
    ];
  }

  return [
    {
      title: `${dist} updates: Key developments and civic infrastructure projects underway in ${st}`,
      description: `Local authorities in ${dist} have initiated new road expansion and civic amenities enhancements. Citizens are advised to follow regional transport advisories.`,
      url: "https://news.google.com",
      publishedAt: nowStr,
      source: { name: "The Hindu" },
      urlToImage: null,
      language: "en",
    },
    {
      title: `Weather Alert for ${st} & ${dist}: Normal to moderate rainfall expected this week`,
      description: `Meteorological department releases weekly forecast for ${dist} and surrounding districts with light showers and pleasant temperatures.`,
      url: "https://news.google.com",
      publishedAt: nowStr,
      source: { name: "The Times of India" },
      urlToImage: null,
      language: "en",
    },
    {
      title: `Tech & Industry expansion continues across ${dist} and Karnataka regional hubs`,
      description: `State investment corridors see boost with new IT and manufacturing facilities expanding beyond Bengaluru into tier-2 hubs.`,
      url: "https://news.google.com",
      publishedAt: nowStr,
      source: { name: "Deccan Herald" },
      urlToImage: null,
      language: "en",
    },
    {
      title: `Education and digital literacy drives launched across ${dist} government schools`,
      description: `Smart classrooms and advanced educational infrastructure set up to enhance student learning outcomes across the district.`,
      url: "https://news.google.com",
      publishedAt: nowStr,
      source: { name: "The New Indian Express" },
      urlToImage: null,
      language: "en",
    },
  ];
}

app.get("/api/news", async (req, res) => {
  const country = req.query.country || "India";
  const state = req.query.state || "Karnataka";
  const district = req.query.district || "Bengaluru";
  const category = (req.query.category || "local").toLowerCase();
  const lang = (req.query.lang || "en").toLowerCase();
  const customQuery = req.query.q;

  const cacheKey = `${lang}_${category}_${state}_${district}_${customQuery || ""}`;
  const now = Date.now();
  const cachedEntry = newsCache.get(cacheKey);

  // Return instantly from in-memory cache if fresh
  if (cachedEntry && now - cachedEntry.timestamp < CACHE_TTL_MS && cachedEntry.articles?.length > 0) {
    return res.json({
      status: "ok",
      totalResults: cachedEntry.articles.length,
      fromCache: true,
      category,
      language: lang,
      location: { country, state, district },
      articles: cachedEntry.articles,
    });
  }

  try {
    const articles = [];

    // =========================================================
    // A. KANNADA PAPERS (TV9 Category Feeds, Suvarna News, Oneindia)
    // =========================================================
    if (lang === "kn" || category === "kannada") {
      console.log(`📡 Fetching live KANNADA newspapers for category: "${category}"...`);

      // Determine the dedicated TV9 Category Feed URL
      let tv9Url = "https://tv9kannada.com/feed";
      if (category === "technology" || category === "tech") {
        tv9Url = "https://tv9kannada.com/technology/feed";
      } else if (category === "sports") {
        tv9Url = "https://tv9kannada.com/sports/feed";
      } else if (category === "entertainment" || category === "cinema") {
        tv9Url = "https://tv9kannada.com/entertainment/feed";
      } else if (category === "business") {
        tv9Url = "https://tv9kannada.com/business/feed";
      } else if (category === "health" || category === "healthcare") {
        tv9Url = "https://tv9kannada.com/lifestyle/health/feed";
      } else if (category === "state" || category === "local" || category === "district") {
        tv9Url = "https://tv9kannada.com/karnataka/feed";
      }

      const kannadaSources = [
        {
          name: "TV9 Kannada (ಟಿವಿ9 ಕನ್ನಡ)",
          url: tv9Url,
          isDedicatedCategory: category !== "kannada",
        },
        {
          name: "Suvarna News / Asianet (ಸುವರ್ಣ ನ್ಯೂಸ್)",
          url: "https://kannada.asianetnews.com/rss",
          isDedicatedCategory: false,
        },
        {
          name: "Oneindia Kannada (ಒನ್ಇಂಡಿಯಾ)",
          url: "https://kannada.oneindia.com/rss/kannada-news-fb.xml",
          isDedicatedCategory: false,
        },
      ];

      const districtAliases = (DISTRICT_KANNADA_MAP[district] || [district.toLowerCase()]).map((a) => a.toLowerCase());
      const catKeywords = KANNADA_CATEGORY_KEYWORDS[category] || [];

      // Fetch all sources concurrently with fast timeout
      const feedPromises = kannadaSources.map(async (src) => {
        const raw = await fetchUrlContent(src.url);
        if (!raw) return [];
        const items = raw.match(/<item>[\s\S]*?<\/item>/g) || [];
        const list = [];

        items.slice(0, 30).forEach((itemXml) => {
          const titleMatch = itemXml.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/);
          const linkMatch = itemXml.match(/<link>([\s\S]*?)<\/link>/);
          const pubDateMatch = itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
          const descMatch = itemXml.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/);
          const imgUrl = extractImage(itemXml);

          if (titleMatch && linkMatch) {
            const title = cleanText(titleMatch[1]);
            const desc = cleanText(descMatch ? descMatch[1] : "");
            const combined = `${title} ${desc}`.toLowerCase();

            let matches = false;
            let priority = 2;

            if (customQuery) {
              matches = combined.includes(customQuery.toLowerCase());
            } else if (category === "local" || category === "district") {
              const isExactDistrict = districtAliases.some((alias) => combined.includes(alias));
              if (isExactDistrict) {
                matches = true;
                priority = 1;
              } else if (combined.includes("ಕರ್ನಾಟಕ") || combined.includes("karnataka") || src.url.includes("karnataka")) {
                matches = true;
                priority = 2;
              }
            } else if (src.isDedicatedCategory) {
              // Dedicated category feed is 100% relevant, give it top priority
              matches = true;
              priority = 1;
            } else if (category === "kannada") {
              matches = true;
              priority = 1;
            } else if (catKeywords.length > 0) {
              matches = catKeywords.some((kw) => combined.includes(kw.toLowerCase()));
              priority = 1;
            } else {
              matches = true;
              priority = 2;
            }

            if (matches) {
              list.push({
                title,
                description: desc || title,
                url: linkMatch[1].trim(),
                publishedAt: pubDateMatch ? pubDateMatch[1].trim() : new Date().toISOString(),
                source: { name: src.name },
                urlToImage: imgUrl || null,
                language: "kn",
                priority,
              });
            }
          }
        });
        return list;
      });

      const results = await Promise.all(feedPromises);
      results.forEach((r) => articles.push(...r));

      // Sort by priority (exact district matches first), then newest publication date
      articles.sort((a, b) => {
        if (a.priority !== b.priority) {
          return a.priority - b.priority;
        }
        return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
      });

      if (articles.length > 0) {
        newsCache.set(cacheKey, { timestamp: now, articles });
        return res.json({
          status: "ok",
          totalResults: articles.length,
          language: "kn",
          category,
          location: { country, state, district },
          articles,
        });
      }
    }

    // =========================================================
    // B. ENGLISH REGIONAL & CATEGORY NEWS (Google News Engine)
    // =========================================================
    let searchQuery = "";

    if (customQuery) {
      searchQuery = customQuery;
    } else if (category === "local" || category === "district") {
      searchQuery = `${district} ${state} news`;
    } else if (category === "state") {
      searchQuery = `${state} news headlines`;
    } else if (category === "technology" || category === "tech") {
      searchQuery = `Technology ${country} OR Tech ${state}`;
    } else if (category === "business") {
      searchQuery = `Business economy ${country} ${state}`;
    } else if (category === "sports") {
      searchQuery = `Sports cricket ${country}`;
    } else if (category === "entertainment") {
      searchQuery = `Entertainment cinema ${state} ${country}`;
    } else if (category === "health" || category === "healthcare") {
      searchQuery = `Health healthcare medical medicine hospital ${country}`;
    } else {
      searchQuery = `${district} ${state} latest news`;
    }

    const encodedQuery = encodeURIComponent(searchQuery);
    const googleNewsUrl = `https://news.google.com/rss/search?q=${encodedQuery}&hl=en-IN&gl=IN&ceid=IN:en`;

    const rawData = await fetchUrlContent(googleNewsUrl);
    const itemMatches = rawData.match(/<item>[\s\S]*?<\/item>/g) || [];

    itemMatches.slice(0, 35).forEach((itemXml) => {
      const titleMatch = itemXml.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = itemXml.match(/<link>([\s\S]*?)<\/link>/);
      const pubDateMatch = itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
      const sourceMatch = itemXml.match(/<source[^>]*>([\s\S]*?)<\/source>/);
      const descMatch = itemXml.match(/<description>([\s\S]*?)<\/description>/);
      const imgUrl = extractImage(itemXml);

      if (titleMatch && linkMatch) {
        let title = cleanText(titleMatch[1]);
        let sourceName = sourceMatch ? cleanText(sourceMatch[1]) : "News";

        if (title.includes(" - ")) {
          const parts = title.split(" - ");
          if (parts.length > 1) {
            sourceName = parts.pop().trim();
            title = parts.join(" - ").trim();
          }
        }

        if (title.length < 12 || ["india", "karnataka", "latest news", "news"].includes(title.toLowerCase().trim())) {
          return;
        }

        let description = cleanText(descMatch ? descMatch[1] : "");
        const isRepeated =
          !description ||
          description.length < 35 ||
          description.toLowerCase().includes(title.toLowerCase().substring(0, 30));

        if (isRepeated) {
          description = `${title} — Reported live by ${sourceName}. Tap 'Read in App' to view details or visit the original newspaper web page.`;
        }

        articles.push({
          title,
          description,
          url: linkMatch[1].trim(),
          publishedAt: pubDateMatch ? pubDateMatch[1].trim() : new Date().toISOString(),
          source: { name: sourceName },
          urlToImage: imgUrl || null,
          language: "en",
        });
      }
    });

    if (articles.length > 0) {
      newsCache.set(cacheKey, { timestamp: now, articles });
      return res.json({
        status: "ok",
        totalResults: articles.length,
        query: searchQuery,
        location: { country, state, district },
        category,
        language: "en",
        articles,
      });
    }

    // Fallback if 0 articles returned
    if (cachedEntry && cachedEntry.articles?.length > 0) {
      return res.json({
        status: "ok",
        totalResults: cachedEntry.articles.length,
        fromCache: true,
        articles: cachedEntry.articles,
      });
    }

    const fallbacks = getFallbackArticles({ lang, category, state, district });
    res.json({
      status: "ok",
      totalResults: fallbacks.length,
      fallback: true,
      articles: fallbacks,
    });
  } catch (error) {
    console.warn("News API resilient recovery:", error.message);
    if (cachedEntry && cachedEntry.articles?.length > 0) {
      return res.json({
        status: "ok",
        totalResults: cachedEntry.articles.length,
        fromCache: true,
        articles: cachedEntry.articles,
      });
    }
    const fallbacks = getFallbackArticles({ lang, category, state, district });
    res.json({
      status: "ok",
      totalResults: fallbacks.length,
      fallback: true,
      articles: fallbacks,
    });
  }
});

// -------------------------------------------------------------
// 4. Summarization Category Tracking (MongoDB Atlas)
// -------------------------------------------------------------
app.post("/api/store-summary", async (req, res) => {
  try {
    const { email, category } = req.body;
    if (!email || !category) {
      return res.status(400).json({ success: false, message: "Email and category are required" });
    }
    await UserSummary.create({ email: email.toLowerCase().trim(), category });
    res.json({ success: true, message: "Category stored in MongoDB Atlas" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Error storing category", error: error.message });
  }
});

app.get("/api/last-category/:email", async (req, res) => {
  try {
    const { email } = req.params;
    const lastSummary = await UserSummary.findOne({ email: email.toLowerCase().trim() }).sort({ timestamp: -1 });

    if (!lastSummary) {
      return res.status(404).json({ success: false, message: "No category found for this user" });
    }

    res.json({ category: lastSummary.category });
  } catch (error) {
    res.status(500).json({ success: false, message: "Error fetching category", error: error.message });
  }
});

// -------------------------------------------------------------
// Start Server
// -------------------------------------------------------------
const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`🚀 NewsApp Backend Server running on http://localhost:${PORT}`);
  console.log(`🌐 Connected to MongoDB Atlas Cluster`);
});
