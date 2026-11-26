/* Questions pour un Zobustron — serveur pour Render (ou n'importe quel hébergeur Node).
   1. Sert les fichiers du jeu (dossier public/).
   2. Relaie l'état des salles en temps réel par WebSocket (/ws) : chaque appareil publie son « état »
      (animateur ou candidat) et reçoit celui de tous les autres appareils de la même salle. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || "/").split("?")[0]);
  if (p === "/healthz") { res.writeHead(200); return res.end("ok"); }
  if (p === "/" || p === "") p = "/index.html";
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Introuvable"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(data);
  });
});

/* Salles : nom -> Map(id -> { ws, p }) */
const rooms = new Map();
let seq = 0;
const MAX_MSG = 16 * 1024, MAX_PER_ROOM = 30;

function broadcast(name) {
  const room = rooms.get(name); if (!room) return;
  const peers = [...room].map(([id, c]) => ({ id, p: c.p }));
  const msg = JSON.stringify({ t: "peers", peers });
  for (const c of room.values()) if (c.ws.readyState === 1) c.ws.send(msg);
}

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: MAX_MSG });
wss.on("connection", ws => {
  const id = "c" + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);
  let roomName = null;
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
  ws.send(JSON.stringify({ t: "hello", id }));
  ws.on("message", raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    if (m.t === "join" && typeof m.room === "string" && /^[a-z0-9-]{1,40}$/.test(m.room)) {
      if (roomName) leave();
      const room = rooms.get(m.room) || new Map();
      if (room.size >= MAX_PER_ROOM) return ws.send(JSON.stringify({ t: "full" }));
      rooms.set(m.room, room); roomName = m.room;
      room.set(id, { ws, p: m.p && typeof m.p === "object" ? m.p : {} });
      broadcast(roomName);
    } else if (m.t === "p" && roomName && m.p && typeof m.p === "object") {
      const c = rooms.get(roomName).get(id); if (c) { c.p = m.p; broadcast(roomName); }
    }
  });
  function leave() {
    const room = rooms.get(roomName); if (!room) return;
    room.delete(id);
    if (!room.size) rooms.delete(roomName); else broadcast(roomName);
    roomName = null;
  }
  ws.on("close", leave);
});

/* Ping toutes les 25 s : détecte les appareils partis et garde la connexion ouverte derrière les proxys. */
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false; try { ws.ping(); } catch {}
  }
}, 25000);

server.listen(PORT, () => console.log(`Zobustron prêt sur le port ${PORT}`));
