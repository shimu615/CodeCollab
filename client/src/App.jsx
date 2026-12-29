import React, { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { Code2, Users, Plus, LogOut, Copy, Send, ArrowLeft, Terminal, Github, Sparkles } from "lucide-react";

const API = "http://localhost:5000/api";
const SOCKET = "http://localhost:5000";
const getToken = () => localStorage.getItem("cc_token");
async function request(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("cc_user") || "null"));
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ username: "", email: "", password: "" });
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [roomCode, setRoomCode] = useState("");
  const [roomName, setRoomName] = useState("");
  const [code, setCode] = useState("// Welcome to CodeCollab!\\n// Share this room code and build something together.\\n\\nfunction greet(name) {\\n  return `Hello, ${name}!`;\\n}\\n\\nconsole.log(greet('world'));");
  const [language, setLanguage] = useState("javascript");
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState("");
  const [notice, setNotice] = useState("");
  const [online, setOnline] = useState(1);
  const socketRef = useRef(null);
  const timerRef = useRef(null);
  const editorRef = useRef(null);

  useEffect(() => { if (user) loadRooms(); }, [user]);
  useEffect(() => () => socketRef.current?.disconnect(), []);

  async function loadRooms() {
    try { setRooms(await request("/rooms")); } catch (e) { setNotice(e.message); }
  }
  async function submitAuth(e) {
    e.preventDefault(); setNotice("");
    try {
      const data = await request(`/auth/${authMode}`, { method: "POST", body: JSON.stringify(authForm) });
      localStorage.setItem("cc_token", data.token);
      localStorage.setItem("cc_user", JSON.stringify(data.user));
      setUser(data.user);
    } catch (e) { setNotice(e.message); }
  }
  function logout() {
    socketRef.current?.disconnect();
    localStorage.removeItem("cc_token"); localStorage.removeItem("cc_user");
    setUser(null); setRoom(null); setRooms([]);
  }
  async function createRoom(e) {
    e.preventDefault();
    try { const created = await request("/rooms", { method: "POST", body: JSON.stringify({ name: roomName }) }); setRoomName(""); await loadRooms(); await enterRoom(created.room_code); }
    catch (e) { setNotice(e.message); }
  }
  async function enterRoom(rawCode) {
    const key = rawCode.trim().toUpperCase();
    if (!key) return;
    try {
      const data = await request(`/rooms/${key}`);
      const history = await request(`/rooms/${key}/messages`);
      setRoom(data); setRoomCode(key); setCode(data.code); setLanguage(data.language); setMessages(history); setNotice("");
      socketRef.current?.disconnect();
      const socket = io(SOCKET, { auth: { token: getToken() } });
      socketRef.current = socket;
      socket.on("connect", () => socket.emit("room:join", { roomCode: key }));
      socket.on("room:state", state => { setCode(state.code); setLanguage(state.language); });
      socket.on("code:updated", update => { setCode(update.code); setLanguage(update.language); });
      socket.on("chat:new", message => setMessages(prev => [...prev, message]));
      socket.on("room:error", setNotice);
      socket.on("room:presence", () => setOnline(n => n + 1));
      socket.on("disconnect", () => setOnline(1));
    } catch (e) { setNotice(e.message); }
  }
  function updateCode(value) {
    setCode(value);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => socketRef.current?.emit("code:update", { roomCode, code: value, language }), 250);
  }
  function updateLanguage(value) {
    setLanguage(value);
    socketRef.current?.emit("code:update", { roomCode, code, language: value });
  }
  function sendMessage(e) {
    e.preventDefault();
    if (!chatText.trim()) return;
    socketRef.current?.emit("chat:send", { roomCode, message: chatText });
    setChatText("");
  }
  async function copyRoom() {
    try { await navigator.clipboard.writeText(roomCode); setNotice("Room code copied!"); }
    catch { setNotice(`Share this room code: ${roomCode}`); }
  }

  if (!user) return <main className="auth-shell">
    <div className="auth-card">
      <div className="brand"><span className="brand-icon"><Code2 /></span><span>Code<span className="accent">Collab</span></span></div>
      <div className="eyebrow"><Sparkles size={14}/> BUILD BETTER, TOGETHER</div>
      <h1>{authMode === "login" ? "Welcome back." : "Create your workspace."}</h1>
      <p className="muted">A shared space for developers to think, code and ship together.</p>
      <form onSubmit={submitAuth} className="auth-form">
        {authMode === "register" && <label>Username<input required value={authForm.username} onChange={e => setAuthForm({ ...authForm, username: e.target.value })} placeholder="Your name"/></label>}
        <label>Email address<input type="email" required value={authForm.email} onChange={e => setAuthForm({ ...authForm, email: e.target.value })} placeholder="you@example.com"/></label>
        <label>Password<input type="password" minLength="6" required value={authForm.password} onChange={e => setAuthForm({ ...authForm, password: e.target.value })} placeholder="At least 6 characters"/></label>
        {notice && <div className="notice">{notice}</div>}
        <button className="primary full">{authMode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="switch-auth">{authMode === "login" ? "New to CodeCollab?" : "Already have an account?"} <button onClick={() => { setAuthMode(authMode === "login" ? "register" : "login"); setNotice(""); }}>{authMode === "login" ? "Create an account" : "Sign in"}</button></p>
      <div className="auth-foot"><span>REAL-TIME COLLABORATION</span><span>·</span><span>MADE FOR DEVELOPERS</span></div>
    </div>
  </main>;

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><span className="brand-icon"><Code2 /></span><span>Code<span className="accent">Collab</span></span></div>
      <div className="top-right"><span className="avatar">{user.username?.[0]?.toUpperCase()}</span><span className="user-name">{user.username}</span><button className="icon-button" title="Sign out" onClick={logout}><LogOut size={17}/></button></div>
    </header>
    {!room ? <main className="dashboard">
      <div className="welcome-row"><div><div className="eyebrow">YOUR DEVELOPER WORKSPACE</div><h1>Good to see you, {user.username}.</h1><p className="muted">Where ideas become working code.</p></div><div className="welcome-mark"><Code2 size={44}/></div></div>
      {notice && <div className="notice">{notice}</div>}
      <section className="dashboard-grid">
        <div className="panel create-panel"><div className="panel-icon"><Plus/></div><h2>Start a new room</h2><p className="muted">Create a shared coding space and invite your team with a room code.</p><form onSubmit={createRoom} className="create-form"><input required value={roomName} onChange={e => setRoomName(e.target.value)} placeholder="e.g. Weekend hackathon"/><button className="primary"><Plus size={17}/> Create room</button></form></div>
        <div className="panel join-panel"><div className="panel-icon violet"><Users/></div><h2>Join a room</h2><p className="muted">Have a room code? Enter it to jump into the collaboration.</p><form onSubmit={e => { e.preventDefault(); enterRoom(roomCode); }} className="join-form"><input value={roomCode} onChange={e => setRoomCode(e.target.value.toUpperCase())} placeholder="ENTER CODE" maxLength={6}/><button className="secondary">Join room <ArrowLeft className="arrow-right" size={16}/></button></form></div>
      </section>
      <section className="rooms-section"><div className="section-heading"><div><h2>Your rooms</h2><p className="muted">Rooms you've created</p></div><span className="count">{rooms.length} ROOMS</span></div>
        {rooms.length ? <div className="room-list">{rooms.map(r => <button className="room-item" key={r.room_code} onClick={() => enterRoom(r.room_code)}><span className="room-symbol"><Terminal/></span><span className="room-info"><strong>{r.name}</strong><small>Room code: {r.room_code} · {r.language}</small></span><span className="open-room">Open room ↗</span></button>)}</div> : <div className="empty-state"><Code2 size={28}/><strong>No rooms yet</strong><span>Create your first room or join a teammate.</span></div>}
      </section>
      <footer className="footer"><span>© 2026 CodeCollab</span><a href="https://github.com/shimu615" target="_blank" rel="noreferrer"><Github size={15}/> github.com/shimu615</a></footer>
    </main> : <main className="workspace">
      <div className="workspace-head"><button className="back-button" onClick={() => { socketRef.current?.disconnect(); setRoom(null); loadRooms(); }}><ArrowLeft size={17}/> Dashboard</button><div className="room-title"><span className="live-dot"/><strong>{room.name}</strong><span className="room-code">{roomCode}</span><button className="copy-button" onClick={copyRoom}><Copy size={14}/> Copy code</button></div><div className="presence"><span className="presence-dot"/>{online} online</div></div>
      {notice && <div className="notice">{notice}</div>}
      <div className="workspace-grid">
        <section className="editor-panel">
          <div className="editor-toolbar"><div className="file-tab"><Code2 size={15}/> main.{language === "javascript" ? "js" : language === "python" ? "py" : language === "html" ? "html" : language === "css" ? "css" : "txt"}</div><select value={language} onChange={e => updateLanguage(e.target.value)}><option value="javascript">JavaScript</option><option value="python">Python</option><option value="html">HTML</option><option value="css">CSS</option><option value="text">Plain text</option></select><span className="sync-label"><span className="live-dot"/> Live sync</span></div>
          <div className="editor-wrap"><div className="line-numbers">{code.split("\n").map((_, i) => <span key={i}>{i + 1}</span>)}</div><textarea ref={editorRef} spellCheck="false" value={code} onChange={e => updateCode(e.target.value)} /></div>
          <div className="editor-foot"><span>UTF-8</span><span>{code.length} characters</span><span>{language.toUpperCase()}</span></div>
        </section>
        <aside className="chat-panel"><div className="chat-heading"><div><h3>Team chat</h3><p className="muted">Talk through the code</p></div><span className="chat-online"><span className="live-dot"/> Live</span></div><div className="messages">{messages.length ? messages.map((m, i) => <div className="message" key={m.id || i}><div className="message-avatar">{m.username?.[0]?.toUpperCase()}</div><div><div className="message-meta"><strong>{m.username}</strong><small>{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></div><p>{m.message}</p></div></div>) : <div className="chat-empty">No messages yet.<br/>Say hello to your team!</div>}</div><form className="chat-form" onSubmit={sendMessage}><input value={chatText} onChange={e => setChatText(e.target.value)} placeholder="Message your team..." maxLength={1000}/><button className="send-button" aria-label="Send message"><Send size={17}/></button></form></aside>
      </div>
    </main>}
  </div>;
}