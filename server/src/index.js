import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "node:http";
import { Server } from "socket.io";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { run, one, all, save } from "./db.js";

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;
const SECRET = process.env.JWT_SECRET || "dev-only-change-this-secret";
const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(cors({ origin }));
app.use(express.json({ limit: "1mb" }));

function tokenFor(user) {
  return jwt.sign({ id: user.id, username: user.username, email: user.email }, SECRET, { expiresIn: "7d" });
}
function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { res.status(401).json({ error: "Please sign in again." }); }
}
function makeCode() { return Math.random().toString(36).slice(2, 8).toUpperCase(); }

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "CodeCollab API" }));

app.post("/api/auth/register", async (req, res) => {
  const { username, email, password } = req.body || {};
  if (!username?.trim() || !email?.trim() || !password || password.length < 6)
    return res.status(400).json({ error: "Username, email and a password of at least 6 characters are required." });
  try {
    const hash = await bcrypt.hash(password, 10);
    run("INSERT INTO users (username,email,password_hash) VALUES (?,?,?)", [username.trim(), email.trim().toLowerCase(), hash]);
    const user = one("SELECT id,username,email FROM users WHERE email=?", [email.trim().toLowerCase()]);
    res.json({ token: tokenFor(user), user });
  } catch { res.status(409).json({ error: "Username or email is already registered." }); }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  const record = one("SELECT * FROM users WHERE email=?", [(email || "").trim().toLowerCase()]);
  if (!record || !(await bcrypt.compare(password || "", record.password_hash)))
    return res.status(401).json({ error: "Incorrect email or password." });
  const user = { id: record.id, username: record.username, email: record.email };
  res.json({ token: tokenFor(user), user });
});

app.get("/api/rooms", auth, (req, res) => {
  res.json(all(`SELECT r.room_code,r.name,r.language,r.created_at,u.username AS owner
    FROM rooms r JOIN users u ON u.id=r.owner_id
    WHERE r.owner_id=? ORDER BY r.id DESC`, [req.user.id]));
});

app.post("/api/rooms", auth, (req, res) => {
  const name = (req.body.name || "").trim().slice(0, 60);
  if (!name) return res.status(400).json({ error: "Room name is required." });
  let code = makeCode();
  while (one("SELECT id FROM rooms WHERE room_code=?", [code])) code = makeCode();
  run("INSERT INTO rooms (room_code,name,owner_id) VALUES (?,?,?)", [code, name, req.user.id]);
  res.status(201).json(one("SELECT room_code,name,language,code FROM rooms WHERE room_code=?", [code]));
});

app.get("/api/rooms/:code", auth, (req, res) => {
  const room = one("SELECT room_code,name,language,code FROM rooms WHERE room_code=?", [req.params.code.toUpperCase()]);
  if (!room) return res.status(404).json({ error: "Room not found." });
  res.json(room);
});

app.get("/api/rooms/:code/messages", auth, (req, res) => {
  const room = one("SELECT id FROM rooms WHERE room_code=?", [req.params.code.toUpperCase()]);
  if (!room) return res.status(404).json({ error: "Room not found." });
  res.json(all("SELECT id,username,message,created_at FROM messages WHERE room_code=? ORDER BY id DESC LIMIT 60", [req.params.code.toUpperCase()]).reverse());
});

const io = new Server(server, { cors: { origin, methods: ["GET", "POST"] } });
io.use((socket, next) => {
  try {
    socket.user = jwt.verify(socket.handshake.auth?.token, SECRET);
    next();
  } catch { next(new Error("Unauthorized")); }
});

io.on("connection", socket => {
  socket.on("room:join", async ({ roomCode } = {}) => {
    const code = (roomCode || "").toUpperCase();
    const room = one("SELECT room_code,code,language FROM rooms WHERE room_code=?", [code]);
    if (!room) return socket.emit("room:error", "Room not found.");
    socket.join(code);
    socket.emit("room:state", room);
    socket.to(code).emit("room:presence", { username: socket.user.username, action: "joined" });
  });

  socket.on("code:update", ({ roomCode, code, language } = {}) => {
    const room = one("SELECT room_code FROM rooms WHERE room_code=?", [(roomCode || "").toUpperCase()]);
    if (!room || typeof code !== "string" || code.length > 100000) return;
    run("UPDATE rooms SET code=?,language=? WHERE room_code=?", [code, language || "javascript", room.room_code]);
    socket.to(room.room_code).emit("code:updated", { code, language: language || "javascript", by: socket.user.username });
  });

  socket.on("chat:send", ({ roomCode, message } = {}) => {
    const code = (roomCode || "").toUpperCase();
    const room = one("SELECT id FROM rooms WHERE room_code=?", [code]);
    const clean = (message || "").trim().slice(0, 1000);
    if (!room || !clean) return;
    run("INSERT INTO messages (room_code,user_id,username,message) VALUES (?,?,?,?)", [code, socket.user.id, socket.user.username, clean]);
    const saved = one("SELECT id,username,message,created_at FROM messages WHERE id=last_insert_rowid()");
    io.to(code).emit("chat:new", saved);
  });
});

server.listen(PORT, () => console.log(`CodeCollab API running at http://localhost:${PORT}`));
