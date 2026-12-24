const express = require("express");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { z } = require("zod");
const storage = require("./db");

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 4173;
const ROOT = __dirname;
const STATIC_DIR = process.env.STATIC_DIR
  ? path.resolve(process.env.STATIC_DIR)
  : (process.env.NODE_ENV === "production" ? path.join(ROOT, "dist") : ROOT);
const DATA_FILE = path.join(ROOT, "data.json");
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : ROOT;
const UPLOADS = process.env.DATA_DIR ? path.join(DATA_DIR, "uploads") : path.join(ROOT, "uploads");
const JWT_SECRET = process.env.JWT_SECRET || "atrof-development-secret-change-in-production";

app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https://images.unsplash.com"],
      mediaSrc: ["'self'", "blob:", "https://images.unsplash.com"],
      connectSrc: ["'self'"],
    },
  },
}));
app.disable("x-powered-by");

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many authentication attempts." },
});

fs.mkdirSync(UPLOADS, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm))$/.test(file.mimetype)),
});

function readDb() {
  const sqliteState = storage.loadState();
  if (sqliteState) return sqliteState;
  if (!fs.existsSync(DATA_FILE)) return { users: [], posts: [], comments: [], follows: [], likes: [], bookmarks: [], notifications: [], activity: [], challenges: [], reports: [], blocks: [], collections: [], messages: [] };
  const db = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  for (const key of ["users","posts","comments","follows","likes","bookmarks","notifications","activity","challenges","reports","blocks","collections","messages"]) {
    if (!Array.isArray(db[key])) db[key] = [];
  }
  return db;
}

function writeDb(db) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
  storage.saveState(db);
}

function uid(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

function now() {
  return new Date().toISOString();
}

function seed() {
  if (fs.existsSync(DATA_FILE)) return;
  const password = bcrypt.hashSync("demo123", 10);
  const db = {
    users: [
      { id: "user_demo", username: "amelia.rose", name: "Amelia Rose", email: "amelia@atrof.ai", password, avatar: "/media/amelia.jpg", bio: "Visual artist exploring synthetic worlds and cinematic futures.", location: "Global", verified: true, reputation: "Featured Creator", createdAt: now() },
      { id: "user_maya", username: "mayasol", name: "Maya Sol", email: "maya@atrof.ai", password, avatar: "/media/maya.jpg", bio: "AI visual worlds and imagined horizons.", location: "London", verified: true, reputation: "Featured Creator", createdAt: now() },
      { id: "user_leo", username: "leo.frames", name: "Leo Martin", email: "leo@atrof.ai", password, avatar: "/media/leo.jpg", bio: "Future relics and urban fiction.", location: "Berlin", verified: false, reputation: "Rising Creator", createdAt: now() },
      { id: "user_nora", username: "norakim", name: "Nora Kim", email: "nora@atrof.ai", password, avatar: "/media/nora.jpg", bio: "Synthetic couture and visual experiments.", location: "Seoul", verified: true, reputation: "Challenge Winner", createdAt: now() },
    ],
    posts: [
      { id: "post_1", userId: "user_maya", text: "A quiet horizon imagined between memory and machine.", image: "/media/horizon.jpg", video: null, tags: ["nature", "dreamworld"], aiOrigin: "AI-created", lineage: "Original work", remixAllowed: false, createdAt: now(), score: 92 },
      { id: "post_2", userId: "user_leo", text: "Future relics of an abandoned city.", image: "/media/city.jpg", video: null, tags: ["travel", "cyberpunk"], aiOrigin: "AI-created", lineage: "Inspired by @urbanarchive", remixAllowed: true, createdAt: new Date(Date.now() - 34 * 60000).toISOString(), score: 88 },
      { id: "post_3", userId: "user_nora", text: "Synthetic couture study — 04.", image: "/media/couture.jpg", video: null, tags: ["fashion", "art"], aiOrigin: "AI-created", lineage: "Original work", remixAllowed: true, createdAt: new Date(Date.now() - 64 * 60000).toISOString(), score: 85 },
      { id: "post_4", userId: "user_demo", text: "Synthetic architecture for an impossible city.", image: "/media/architecture.jpg", video: null, tags: ["architecture", "future"], aiOrigin: "AI-created", lineage: "Original work", remixAllowed: false, createdAt: new Date(Date.now() - 120 * 60000).toISOString(), score: 81 },
    ],
    comments: [
      { id: "comment_1", postId: "post_1", userId: "user_demo", text: "Juda chiroyli!", createdAt: now() },
      { id: "comment_2", postId: "post_1", userId: "user_leo", text: "Amazing frame.", createdAt: now() },
    ],
    follows: [{ followerId: "user_demo", followingId: "user_maya" }, { followerId: "user_demo", followingId: "user_nora" }],
    likes: [{ userId: "user_demo", postId: "post_2" }, { userId: "user_maya", postId: "post_1" }],
    bookmarks: [],
    notifications: [{ id: "notification_1", userId: "user_demo", actorId: "user_maya", type: "like", postId: "post_1", text: "Maya Collins postingizni yoqtirdi", read: false, createdAt: now() }],
    activity: [],
    challenges: [
      { id: "challenge_dreamworlds", title: "Dream Worlds", description: "Build a place that could exist only in a dream.", deadline: "2027-01-01", submissions: 1248, status: "active" },
      { id: "challenge_syntheticfashion", title: "Synthetic Fashion", description: "Turn a future garment into a visual story.", deadline: "2027-01-15", submissions: 862, status: "active" }
    ],
    reports: [],
    blocks: [],
    collections: [],
    messages: []
  };
  writeDb(db);
}
seed();

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use("/uploads", express.static(UPLOADS));
app.use("/media", express.static(path.join(ROOT, "media")));
app.use("/api", apiLimiter);

app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && req.path.startsWith("/api/")) {
    const origin = req.get("origin");
    if (process.env.NODE_ENV === "production" && origin) {
      const allowed = (process.env.CORS_ORIGINS || "").split(",").map(v => v.trim()).filter(Boolean);
      if (allowed.length && !allowed.includes(origin)) return res.status(403).json({ error: "Origin is not allowed" });
    }
  }
  next();
});

app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) {
    storage.insertAnalytics("http_request", req.userId || null, { method: req.method, path: req.path });
  }
  next();
});

function auth(req, res, next) {
  const token = req.cookies?.vyve_token || (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Kirish talab qilinadi" });
  try {
    req.userId = jwt.verify(token, JWT_SECRET).sub;
    next();
  } catch {
    res.status(401).json({ error: "Sessiya muddati tugagan" });
  }
}

function publicUser(db, user) {
  if (!user) return null;
  const followers = db.follows.filter(f => f.followingId === user.id).length;
  const following = db.follows.filter(f => f.followerId === user.id).length;
  const postCount = db.posts.filter(p => p.userId === user.id).length;
  return { id: user.id, username: user.username, name: user.name, email: user.email, avatar: user.avatar, bio: user.bio, location: user.location, verified: user.verified, reputation: user.reputation || "Rising Creator", followers, following, postCount, createdAt: user.createdAt };
}

function decoratePost(db, post, viewerId) {
  const user = db.users.find(u => u.id === post.userId);
  const likes = db.likes.filter(l => l.postId === post.id).length;
  const comments = db.comments.filter(c => c.postId === post.id).length;
  return { ...post, user: publicUser(db, user), likes, liked: db.likes.some(l => l.postId === post.id && l.userId === viewerId), bookmarked: db.bookmarks.some(b => b.postId === post.id && b.userId === viewerId), commentCount: comments };
}

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "ATROF", time: now() }));

app.post("/api/auth/register", authLimiter, async (req, res) => {
  const db = readDb();
  const schema = z.object({
    name: z.string().trim().min(2).max(60),
    email: z.string().trim().email().max(254).optional(),
    login: z.string().trim().email().max(254).optional(),
    username: z.string().trim().regex(/^[a-z0-9_.]{3,30}$/i),
    password: z.string().min(8).max(128),
    invite: z.string().trim().optional(),
  }).refine(v => v.email || v.login, { message: "Email is required" });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid registration" });
  const name = parsed.data.name;
  const email = String(parsed.data.email || parsed.data.login || "").toLowerCase();
  const password = parsed.data.password;
  const invite = String(req.body.invite || "").trim().toUpperCase();
  if (invite !== "ATROF-BETA") return res.status(403).json({ error: "Private beta invite code is required" });
  let username = parsed.data.username.toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_.]/g, "");
  if (!name || !email || !username || password.length < 6) return res.status(400).json({ error: "Ism, username, email va kamida 6 belgili parol kerak" });
  if (db.users.some(u => u.email === email || u.username === username)) return res.status(409).json({ error: "Email yoki username band" });
  const user = { id: uid("user"), username, name, email, password: await bcrypt.hash(password, 12), avatar: "", bio: "", location: "", verified: false, createdAt: now() };
  db.users.push(user); writeDb(db);
  const token = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: "30d" });
  res.cookie("vyve_token", token, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "true", maxAge: 30 * 86400000 }).status(201).json({ user: publicUser(db, user) });
});

app.post("/api/auth/login", authLimiter, async (req, res) => {
  const db = readDb();
  const parsed = z.object({
    login: z.string().trim().min(3).max(254),
    password: z.string().min(6).max(128),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid login" });
  const login = parsed.data.login.toLowerCase();
  const password = parsed.data.password;
  const user = db.users.find(u => u.email === login || u.username === login);
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ error: "Login yoki parol noto‘g‘ri" });
  const token = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: "30d" });
  res.cookie("vyve_token", token, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "true", maxAge: 30 * 86400000 }).json({ user: publicUser(db, user) });
});

app.post("/api/auth/logout", (_req, res) => res.clearCookie("vyve_token").json({ ok: true }));

app.get("/api/me", auth, (req, res) => {
  const db = readDb();
  const user = db.users.find(u => u.id === req.userId);
  res.json({ user: publicUser(db, user) });
});

app.patch("/api/me", auth, (req, res) => {
  const db = readDb();
  const user = db.users.find(u => u.id === req.userId);
  for (const key of ["name", "username", "bio", "location", "avatar"]) {
    if (typeof req.body[key] === "string") user[key] = req.body[key].trim();
  }
  if (typeof req.body.privateAccount === "boolean") user.privateAccount = req.body.privateAccount;
  if (db.users.some(u => u.id !== user.id && u.username === user.username)) return res.status(409).json({ error: "Username band" });
  writeDb(db); res.json({ user: publicUser(db, user) });
});

app.delete("/api/me", auth, (req, res) => {
  const db = readDb();
  db.users = db.users.filter(u => u.id !== req.userId);
  db.posts = db.posts.filter(p => p.userId !== req.userId);
  db.comments = db.comments.filter(c => c.userId !== req.userId);
  db.follows = db.follows.filter(f => f.followerId !== req.userId && f.followingId !== req.userId);
  db.likes = db.likes.filter(l => l.userId !== req.userId);
  db.bookmarks = db.bookmarks.filter(b => b.userId !== req.userId);
  db.messages = db.messages.filter(m => m.senderId !== req.userId && m.receiverId !== req.userId);
  writeDb(db);
  res.clearCookie("vyve_token").json({ ok: true });
});

app.get("/api/feed", auth, (req, res) => {
  const db = readDb();
  const mode = String(req.query.mode || "for-you");
  let posts = db.posts.map(p => decoratePost(db, p, req.userId));
  if (mode === "following") {
    const following = new Set(db.follows.filter(f => f.followerId === req.userId).map(f => f.followingId));
    posts = posts.filter(p => following.has(p.userId));
  }
  posts.sort((a, b) => {
    const aFollow = db.follows.some(f => f.followerId === req.userId && f.followingId === a.userId) ? 12 : 0;
    const bFollow = db.follows.some(f => f.followerId === req.userId && f.followingId === b.userId) ? 12 : 0;
    const aScore = (a.score || 50) + a.likes * 0.02 + aFollow;
    const bScore = (b.score || 50) + b.likes * 0.02 + bFollow;
    return bScore - aScore || new Date(b.createdAt) - new Date(a.createdAt);
  });
  res.json({ posts });
});

app.get("/api/explore", auth, (req, res) => {
  const db = readDb();
  const category = String(req.query.category || "All").toLowerCase();
  const q = String(req.query.q || "").trim().toLowerCase();
  let posts = db.posts
    .filter(p => p.status !== "deleted" && (p.image || p.video))
    .map(p => decoratePost(db, p, req.userId));
  if (category !== "all") {
    posts = posts.filter(p =>
      `${p.text || ""} ${(p.tags || []).join(" ")}`.toLowerCase().includes(category)
    );
  }
  if (q) {
    posts = posts.filter(p =>
      `${p.text || ""} ${(p.tags || []).join(" ")} ${p.user?.name || ""} ${p.user?.username || ""}`
        .toLowerCase().includes(q)
    );
  }
  posts.sort((a, b) =>
    (b.likes + b.commentCount * 2 + (b.score || 50) * 0.15) -
    (a.likes + a.commentCount * 2 + (a.score || 50) * 0.15)
  );
  res.json({ posts });
});

app.post("/api/posts", auth, upload.fields([{ name: "image", maxCount: 1 }, { name: "video", maxCount: 1 }]), (req, res) => {
  const db = readDb();
  const text = String(req.body.text || "").trim();
  const imageFile = req.files?.image?.[0];
  const videoFile = req.files?.video?.[0];
  if (!text && !imageFile && !videoFile) return res.status(400).json({ error: "A caption or AI visual is required" });
  if (!req.body.aiOrigin) return res.status(400).json({ error: "AI origin declaration is required" });
  const post = { id: uid("post"), userId: req.userId, text, image: imageFile ? `/uploads/${imageFile.filename}` : null, video: videoFile ? `/uploads/${videoFile.filename}` : null, tags: [...new Set(String(req.body.tags || "").match(/#[\w]+/g) || String(req.body.tags || "").split(/[,\s]+/).filter(Boolean).map(t => t.replace(/^#/,"")))], aiOrigin: req.body.aiOrigin, lineage: req.body.lineage || "Original work", remixAllowed: req.body.remixAllowed === "true", createdAt: now(), score: 50 };
  db.posts.unshift(post); db.activity.unshift({ id: uid("activity"), userId: req.userId, type: "post", postId: post.id, createdAt: now() });
  writeDb(db); res.status(201).json({ post: decoratePost(db, post, req.userId) });
});

app.get("/api/posts/media", auth, (req, res) => {
  const db = readDb();
  const kind = String(req.query.kind || "image");
  let posts = kind === "video"
    ? db.posts.filter(p => p.status !== "deleted" && p.video && String(p.video).startsWith("/uploads/"))
    : db.posts.filter(p => p.status !== "deleted" && p.image && String(p.image).startsWith("/uploads/"));
  posts = posts.map(p => decoratePost(db, p, req.userId));
  posts.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ posts });
});

app.get("/api/posts/:id", auth, (req, res) => {
  const db = readDb();
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: "Post topilmadi" });
  res.json({ post: decoratePost(db, post, req.userId) });
});

app.delete("/api/posts/:id", auth, (req, res) => {
  const db = readDb();
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: "Post topilmadi" });
  if (post.userId !== req.userId) return res.status(403).json({ error: "Bu postni o‘chirib bo‘lmaydi" });
  db.posts = db.posts.filter(p => p.id !== post.id);
  db.comments = db.comments.filter(c => c.postId !== post.id);
  db.likes = db.likes.filter(l => l.postId !== post.id);
  db.bookmarks = db.bookmarks.filter(b => b.postId !== post.id);
  writeDb(db); res.json({ ok: true });
});

app.put("/api/posts/:id/like", auth, (req, res) => {
  const db = readDb();
  if (!db.posts.some(p => p.id === req.params.id)) return res.status(404).json({ error: "Post topilmadi" });
  const existing = db.likes.find(l => l.userId === req.userId && l.postId === req.params.id);
  if (!existing) {
    db.likes.push({ userId: req.userId, postId: req.params.id });
    const post = db.posts.find(p => p.id === req.params.id);
    if (post.userId !== req.userId) db.notifications.unshift({ id: uid("notification"), userId: post.userId, actorId: req.userId, type: "like", postId: post.id, text: "postingizni yoqtirdi", read: false, createdAt: now() });
  } else db.likes = db.likes.filter(l => !(l.userId === req.userId && l.postId === req.params.id));
  writeDb(db);
  const post = db.posts.find(p => p.id === req.params.id);
  res.json({ post: decoratePost(db, post, req.userId) });
});

app.put("/api/posts/:id/bookmark", auth, (req, res) => {
  const db = readDb();
  if (!db.posts.some(p => p.id === req.params.id)) return res.status(404).json({ error: "Post topilmadi" });
  const existing = db.bookmarks.find(b => b.userId === req.userId && b.postId === req.params.id);
  if (existing) db.bookmarks = db.bookmarks.filter(b => !(b.userId === req.userId && b.postId === req.params.id));
  else db.bookmarks.push({ userId: req.userId, postId: req.params.id, createdAt: now() });
  writeDb(db);
  const post = db.posts.find(p => p.id === req.params.id);
  res.json({ post: decoratePost(db, post, req.userId) });
});

app.get("/api/posts/:id/comments", auth, (req, res) => {
  const db = readDb();
  const comments = db.comments.filter(c => c.postId === req.params.id).map(c => ({ ...c, user: publicUser(db, db.users.find(u => u.id === c.userId)) })).sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt));
  res.json({ comments });
});

app.post("/api/posts/:id/comments", auth, (req, res) => {
  const db = readDb();
  const text = String(req.body.text || "").trim();
  if (!text) return res.status(400).json({ error: "Izoh bo‘sh bo‘lmasligi kerak" });
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: "Post topilmadi" });
  const comment = { id: uid("comment"), postId: post.id, userId: req.userId, text, createdAt: now() };
  db.comments.push(comment);
  if (post.userId !== req.userId) db.notifications.unshift({ id: uid("notification"), userId: post.userId, actorId: req.userId, type: "comment", postId: post.id, text: "postingizga izoh qoldirdi", read: false, createdAt: now() });
  writeDb(db);
  res.status(201).json({ comment: { ...comment, user: publicUser(db, db.users.find(u => u.id === req.userId)) } });
});

app.put("/api/users/:id/follow", auth, (req, res) => {
  const db = readDb();
  const target = db.users.find(u => u.id === req.params.id || u.username === req.params.id);
  if (!target) return res.status(404).json({ error: "Foydalanuvchi topilmadi" });
  if (target.id === req.userId) return res.status(400).json({ error: "O‘zingizga obuna bo‘la olmaysiz" });
  const existing = db.follows.find(f => f.followerId === req.userId && f.followingId === target.id);
  if (existing) db.follows = db.follows.filter(f => !(f.followerId === req.userId && f.followingId === target.id));
  else {
    db.follows.push({ followerId: req.userId, followingId: target.id, createdAt: now() });
    db.notifications.unshift({ id: uid("notification"), userId: target.id, actorId: req.userId, type: "follow", text: "started following you", read: false, createdAt: now() });
  }
  writeDb(db); res.json({ following: !existing, user: publicUser(db, target) });
});

app.get("/api/users/:id", auth, (req, res) => {
  const db = readDb();
  const user = db.users.find(u => u.id === req.params.id || u.username === req.params.id);
  if (!user) return res.status(404).json({ error: "Foydalanuvchi topilmadi" });
  const posts = db.posts.filter(p => p.userId === user.id).map(p => decoratePost(db, p, req.userId));
  res.json({ user: publicUser(db, user), posts, following: db.follows.some(f => f.followerId === req.userId && f.followingId === user.id) });
});

app.get("/api/search", auth, (req, res) => {
  const db = readDb();
  const q = String(req.query.q || "").trim().toLowerCase();
  if (!q) return res.json({ users: [], posts: [] });
  const users = db.users.filter(u => `${u.name} ${u.username} ${u.bio}`.toLowerCase().includes(q)).map(u => publicUser(db, u)).slice(0, 20);
  const posts = db.posts.filter(p => `${p.text} ${(p.tags || []).join(" ")}`.toLowerCase().includes(q)).map(p => decoratePost(db, p, req.userId)).slice(0, 30);
  res.json({ users, posts });
});

app.get("/api/bookmarks", auth, (req, res) => {
  const db = readDb();
  const ids = new Set(db.bookmarks.filter(b => b.userId === req.userId).map(b => b.postId));
  res.json({ posts: db.posts.filter(p => ids.has(p.id)).map(p => decoratePost(db, p, req.userId)) });
});

app.get("/api/reels", auth, (req, res) => {
  const db = readDb();
  const reels = db.posts.filter(p => p.video).map(p => decoratePost(db, p, req.userId));
  res.json({ reels });
});


app.get("/api/notifications", auth, (req, res) => {
  const db = readDb();
  const notifications = db.notifications.filter(n => n.userId === req.userId).map(n => ({ ...n, actor: publicUser(db, db.users.find(u => u.id === n.actorId)) }));
  res.json({ notifications });
});

app.put("/api/notifications/read", auth, (req, res) => {
  const db = readDb();
  db.notifications.forEach(n => { if (n.userId === req.userId) n.read = true; });
  writeDb(db); res.json({ ok: true });
});

app.get("/api/challenges", auth, (req, res) => {
  const db = readDb();
  res.json({ challenges: db.challenges || [] });
});

app.post("/api/challenges/:id/submissions", auth, (req, res) => {
  const db = readDb();
  const challenge = (db.challenges || []).find(c => c.id === req.params.id);
  if (!challenge) return res.status(404).json({ error: "Challenge not found" });
  challenge.submissions = (challenge.submissions || 0) + 1;
  db.activity.unshift({ id: uid("activity"), userId: req.userId, type: "challenge_submission", challengeId: challenge.id, postId: req.body.postId || null, createdAt: now() });
  writeDb(db); res.status(201).json({ challenge });
});

app.post("/api/reports", auth, (req, res) => {
  const db = readDb();
  const reason = String(req.body.reason || "").trim();
  if (!reason) return res.status(400).json({ error: "A report reason is required" });
  const report = { id: uid("report"), reporterId: req.userId, postId: req.body.postId || null, userId: req.body.userId || null, reason, status: "open", createdAt: now() };
  db.reports.push(report);
  writeDb(db);
  storage.insertReport(report);
  res.status(201).json({ ok: true });
});

function adminAuth(req, res, next) {
  const key = req.get("x-admin-key") || "";
  if (!process.env.ADMIN_API_KEY) {
    if (process.env.NODE_ENV === "production") return res.status(503).json({ error: "Admin API is not configured" });
  } else if (key !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Admin authentication required" });
  }
  next();
}

app.get("/api/admin/reports", adminAuth, (req, res) => {
  const db = readDb();
  res.json({ reports: db.reports.map(report => ({
    ...report,
    reporter: publicUser(db, db.users.find(u => u.id === report.reporterId)),
  })) });
});

app.put("/api/admin/reports/:id", adminAuth, (req, res) => {
  const db = readDb();
  const report = db.reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: "Report not found" });
  const decision = String(req.body.decision || "").toLowerCase();
  if (!["dismiss","remove_post","suspend_user","block_creator"].includes(decision)) {
    return res.status(400).json({ error: "Invalid moderation decision" });
  }
  report.status = "resolved";
  report.decision = decision;
  report.resolvedAt = now();
  if (decision === "remove_post" && report.postId) {
    db.posts = db.posts.filter(p => p.id !== report.postId);
  }
  if (decision === "block_creator" && report.userId) {
    if (!db.blocks.some(b => b.blockerId === "system" && b.blockedId === report.userId)) {
      db.blocks.push({ blockerId: "system", blockedId: report.userId, createdAt: now() });
    }
  }
  writeDb(db);
  storage.insertModerationLog({
    id: uid("moderation"),
    moderatorId: "admin",
    action: decision,
    targetType: "report",
    targetId: report.id,
    reason: String(req.body.reason || ""),
    createdAt: now(),
  });
  res.json({ report });
});

app.get("/api/admin/analytics", adminAuth, (req, res) => {
  const db = readDb();
  res.json({
    users: db.users.length,
    posts: db.posts.length,
    comments: db.comments.length,
    follows: db.follows.length,
    reportsOpen: db.reports.filter(r => r.status !== "resolved").length,
    messages: db.messages.length,
  });
});

app.put("/api/users/:id/block", auth, (req, res) => {
  const db = readDb();
  const target = db.users.find(u => u.id === req.params.id || u.username === req.params.id);
  if (!target) return res.status(404).json({ error: "Creator not found" });
  if (target.id === req.userId) return res.status(400).json({ error: "You cannot block yourself" });
  const existing = db.blocks.find(b => b.blockerId === req.userId && b.blockedId === target.id);
  if (existing) db.blocks = db.blocks.filter(b => !(b.blockerId === req.userId && b.blockedId === target.id));
  else db.blocks.push({ blockerId: req.userId, blockedId: target.id, createdAt: now() });
  writeDb(db); res.json({ blocked: !existing });
});

app.post("/api/collections", auth, (req, res) => {
  const db = readDb();
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ error: "Collection name is required" });
  const collection = { id: uid("collection"), userId: req.userId, name, postIds: [], createdAt: now(), updatedAt: now() };
  db.collections.push(collection); writeDb(db); res.status(201).json({ collection });
});

app.get("/api/collections", auth, (req, res) => {
  const db = readDb();
  res.json({ collections: db.collections.filter(c => c.userId === req.userId) });
});

app.post("/api/collections/:id/posts", auth, (req, res) => {
  const db = readDb();
  const collection = db.collections.find(c => c.id === req.params.id && c.userId === req.userId);
  if (!collection) return res.status(404).json({ error: "Collection not found" });
  if (!req.body.postId) return res.status(400).json({ error: "Post is required" });
  if (!collection.postIds.includes(req.body.postId)) collection.postIds.push(req.body.postId);
  collection.updatedAt = now(); writeDb(db); res.json({ collection });
});

app.get("/api/messages/:userId", auth, (req, res) => {
  const db = readDb();
  const messages = db.messages.filter(m =>
    (m.senderId === req.userId && m.receiverId === req.params.userId) ||
    (m.receiverId === req.userId && m.senderId === req.params.userId)
  ).sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt)).map(m => ({
    ...m,
    sender: publicUser(db, db.users.find(u => u.id === m.senderId))
  }));
  res.json({ messages });
});

app.post("/api/messages/:userId", auth, (req, res) => {
  const db = readDb();
  if (!db.users.some(u => u.id === req.params.userId)) return res.status(404).json({ error: "Creator not found" });
  const text = String(req.body.text || "").trim();
  if (!text) return res.status(400).json({ error: "Message cannot be empty" });
  const message = { id: uid("message"), senderId: req.userId, receiverId: req.params.userId, text, createdAt: now(), read: false };
  db.messages.push(message);
  db.notifications.unshift({ id: uid("notification"), userId: req.params.userId, actorId: req.userId, type: "message", text: "sent you a direct message", read: false, createdAt: now() });
  writeDb(db); res.status(201).json({ message: { ...message, sender: publicUser(db, db.users.find(u => u.id === req.userId)) } });
});

app.get("/api/conversations", auth, (req, res) => {
  const db = readDb();
  const partnerIds = new Set();
  for (const message of db.messages) {
    if (message.senderId === req.userId) partnerIds.add(message.receiverId);
    if (message.receiverId === req.userId) partnerIds.add(message.senderId);
  }
  const conversations = [...partnerIds].map(partnerId => {
    const messages = db.messages
      .filter(m =>
        (m.senderId === req.userId && m.receiverId === partnerId) ||
        (m.receiverId === req.userId && m.senderId === partnerId)
      )
      .sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt));
    const unread = messages.filter(m => m.receiverId === req.userId && !m.read).length;
    return {
      user: publicUser(db, db.users.find(u => u.id === partnerId)),
      lastMessage: messages[messages.length - 1] || null,
      unread,
    };
  }).sort((a,b) => new Date(b.lastMessage?.createdAt || 0) - new Date(a.lastMessage?.createdAt || 0));
  res.json({ conversations });
});

app.put("/api/conversations/:userId/read", auth, (req, res) => {
  const db = readDb();
  let unread = 0;
  db.messages.forEach(message => {
    if (message.senderId === req.params.userId && message.receiverId === req.userId && !message.read) {
      message.read = true;
      unread++;
    }
  });
  writeDb(db);
  res.json({ unreadMarked: unread });
});

app.use(express.static(STATIC_DIR, {
  extensions: ["html"],
  setHeaders(res, filePath) {
    if (/\.(js|css|html|json|webmanifest)$/.test(filePath)) {
      res.setHeader("Cache-Control", "no-cache");
    } else if (/\.(jpg|jpeg|png|gif|webp|svg|mp4|webm|woff2?)$/.test(filePath)) {
      res.setHeader("Cache-Control", "public, max-age=86400");
    }
  },
}));
app.get("*splat", (req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) return next();
  res.sendFile(path.join(STATIC_DIR, "index.html"));
});

app.listen(PORT, "0.0.0.0", () => console.log(`ATROF social platform listening on http://0.0.0.0:${PORT}`));
