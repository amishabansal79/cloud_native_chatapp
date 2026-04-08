const express = require("express");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const dataDirectory = path.join(__dirname, "data");
const stateFile = path.join(dataDirectory, "chat-state.json");

const defaultRooms = [
  {
    id: "design",
    name: "Design chat",
    description: "General collaboration room for the project team.",
    type: "Public",
    activity: "Live",
    focus: "Design"
  },
  {
    id: "backend",
    name: "Backend sync",
    description: "API contracts, WebSocket logic, and health checks.",
    type: "Technical",
    activity: "Planning",
    focus: "Backend"
  },
  {
    id: "monitoring",
    name: "Monitoring lab",
    description: "Prometheus, Grafana, alerts, and auto-scaling ideas.",
    type: "Ops",
    activity: "Review",
    focus: "Monitoring"
  },
  {
    id: "demo",
    name: "Final demo",
    description: "Presentation flow, viva prep, and deployment screenshots.",
    type: "Presentation",
    activity: "Ready",
    focus: "Demo"
  }
];

function ensureStateFile() {
  if (!fs.existsSync(dataDirectory)) {
    fs.mkdirSync(dataDirectory, { recursive: true });
  }

  if (!fs.existsSync(stateFile)) {
    fs.writeFileSync(
      stateFile,
      JSON.stringify(
        {
          rooms: defaultRooms.map((room) => ({
            ...room,
            history: []
          }))
        },
        null,
        2
      )
    );
  }
}

function loadState() {
  ensureStateFile();

  try {
    const raw = fs.readFileSync(stateFile, "utf8");
    const parsed = JSON.parse(raw);
    const savedRooms = Array.isArray(parsed.rooms) ? parsed.rooms : [];
    const knownRooms = new Map();

    defaultRooms.forEach((room) => {
      knownRooms.set(room.id, {
        ...room,
        history: [],
        members: new Map()
      });
    });

    savedRooms.forEach((room) => {
      knownRooms.set(room.id, {
        id: room.id,
        name: room.name,
        description: room.description,
        type: room.type || "Custom",
        activity: room.activity || "Live",
        focus: room.focus || "Collaboration",
        history: Array.isArray(room.history) ? room.history : [],
        members: new Map()
      });
    });

    return knownRooms;
  } catch (_error) {
    return new Map(
      defaultRooms.map((room) => [
        room.id,
        {
          ...room,
          history: [],
          members: new Map()
        }
      ])
    );
  }
}

const rooms = loadState();
const activeEmails = new Map();

function persistState() {
  ensureStateFile();

  const payload = {
    rooms: Array.from(rooms.values()).map((room) => ({
      id: room.id,
      name: room.name,
      description: room.description,
      type: room.type,
      activity: room.activity,
      focus: room.focus,
      history: room.history
    }))
  };

  fs.writeFileSync(stateFile, JSON.stringify(payload, null, 2));
}

function listRooms() {
  return Array.from(rooms.values()).map((room) => ({
    id: room.id,
    name: room.name,
    description: room.description,
    type: room.type,
    activity: room.activity,
    focus: room.focus,
    onlineCount: room.members.size,
    historyCount: room.history.length
  }));
}

function emitRoomCatalog() {
  io.emit("room-catalog", {
    rooms: listRooms()
  });
}

function emitRoomState(roomId) {
  const room = rooms.get(roomId);

  if (!room) {
    return;
  }

  io.to(roomId).emit("room-state", {
    roomId,
    memberCount: room.members.size,
    members: Array.from(room.members.values())
  });
}

function sendRoomSnapshot(socket, roomId) {
  const room = rooms.get(roomId);

  if (!room) {
    return;
  }

  socket.emit("room-history", {
    roomId,
    history: room.history
  });

  socket.emit("room-state", {
    roomId,
    memberCount: room.members.size,
    members: Array.from(room.members.values())
  });
}

function addHistoryEntry(roomId, entry) {
  const room = rooms.get(roomId);

  if (!room) {
    return;
  }

  room.history.push(entry);
  persistState();
}

function createSystemEntry(text) {
  return {
    kind: "system",
    text,
    timestamp: new Date().toISOString()
  };
}

function createMessageEntry(member, text) {
  return {
    kind: "message",
    username: member.username,
    email: member.email,
    avatarSeed: member.avatarSeed,
    text,
    timestamp: new Date().toISOString()
  };
}

function createRoomId(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "room";

  let candidate = base;
  let index = 2;

  while (rooms.has(candidate)) {
    candidate = `${base}-${index}`;
    index += 1;
  }

  return candidate;
}

function moveMemberToRoom(socket, nextRoomId) {
  const member = socket.data.member;
  const nextRoom = rooms.get(nextRoomId);

  if (!member || !nextRoom) {
    return;
  }

  const previousRoomId = socket.data.roomId;

  if (previousRoomId && rooms.has(previousRoomId)) {
    const previousRoom = rooms.get(previousRoomId);
    previousRoom.members.delete(member.email);
    socket.leave(previousRoomId);

    const leaveEntry = createSystemEntry(`${member.username} left the room`);
    previousRoom.history.push(leaveEntry);
    io.to(previousRoomId).emit("system-message", leaveEntry);
    emitRoomState(previousRoomId);
  }

  socket.join(nextRoomId);
  socket.data.roomId = nextRoomId;
  nextRoom.members.set(member.email, member);

  const joinEntry = createSystemEntry(`${member.username} joined the room`);
  nextRoom.history.push(joinEntry);
  io.to(nextRoomId).emit("system-message", joinEntry);

  persistState();
  emitRoomCatalog();
  emitRoomState(nextRoomId);

  socket.emit("room-joined", {
    room: {
      id: nextRoom.id,
      name: nextRoom.name,
      description: nextRoom.description,
      type: nextRoom.type,
      activity: nextRoom.activity,
      focus: nextRoom.focus
    }
  });
  sendRoomSnapshot(socket, nextRoomId);
}

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    roomCount: rooms.size,
    activeMembers: activeEmails.size,
    totalMessages: Array.from(rooms.values()).reduce(
      (sum, room) => sum + room.history.filter((entry) => entry.kind === "message").length,
      0
    )
  });
});

io.on("connection", (socket) => {
  socket.emit("room-catalog", {
    rooms: listRooms()
  });

  socket.on("create-room", (payload) => {
    const name = typeof payload?.name === "string" ? payload.name.trim().slice(0, 30) : "";
    const description =
      typeof payload?.description === "string" ? payload.description.trim().slice(0, 120) : "";

    if (!name || !description) {
      socket.emit("create-room-error", "Enter a room name and description.");
      return;
    }

    const roomId = createRoomId(name);

    rooms.set(roomId, {
      id: roomId,
      name,
      description,
      type: "Custom",
      activity: "New",
      focus: "Collaboration",
      history: [],
      members: new Map()
    });

    persistState();
    emitRoomCatalog();

    socket.emit("create-room-success", {
      roomId
    });
  });

  socket.on("join-chat", (payload) => {
    const username =
      typeof payload?.username === "string" ? payload.username.trim().slice(0, 24) : "";
    const email = typeof payload?.email === "string" ? payload.email.trim().toLowerCase() : "";
    const roomId = typeof payload?.roomId === "string" ? payload.roomId : "";
    const room = rooms.get(roomId);

    if (!username) {
      socket.emit("join-error", "Enter a valid name to join the chat.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      socket.emit("join-error", "Enter a valid email address.");
      return;
    }

    if (!room) {
      socket.emit("join-error", "Choose a valid room before joining.");
      return;
    }

    if (activeEmails.has(email) && activeEmails.get(email) !== socket.id) {
      socket.emit("join-error", "This email is already active in the chat application.");
      return;
    }

    const member = {
      id: socket.id,
      username,
      email,
      avatarSeed: username.charAt(0).toUpperCase(),
      joinedAt: new Date().toISOString()
    };

    socket.data.member = member;
    activeEmails.set(email, socket.id);

    socket.emit("join-success", {
      member
    });

    moveMemberToRoom(socket, roomId);
  });

  socket.on("switch-room", (payload) => {
    const roomId = typeof payload?.roomId === "string" ? payload.roomId : "";

    if (!socket.data.member) {
      socket.emit("join-error", "Join the chat before switching rooms.");
      return;
    }

    if (!rooms.has(roomId)) {
      socket.emit("join-error", "That room does not exist.");
      return;
    }

    if (socket.data.roomId === roomId) {
      sendRoomSnapshot(socket, roomId);
      return;
    }

    moveMemberToRoom(socket, roomId);
  });

  socket.on("chat-message", (messageText) => {
    const text = typeof messageText === "string" ? messageText.trim().slice(0, 300) : "";
    const member = socket.data.member;
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);

    if (!text || !member || !room) {
      return;
    }

    const messageEntry = createMessageEntry(member, text);
    room.history.push(messageEntry);
    persistState();

    io.to(roomId).emit("chat-message", messageEntry);
    emitRoomCatalog();
  });

  socket.on("disconnect", () => {
    const member = socket.data.member;
    const roomId = socket.data.roomId;

    if (!member) {
      return;
    }

    activeEmails.delete(member.email);

    if (roomId && rooms.has(roomId)) {
      const room = rooms.get(roomId);
      room.members.delete(member.email);

      const leaveEntry = createSystemEntry(`${member.username} left the room`);
      room.history.push(leaveEntry);
      persistState();

      io.to(roomId).emit("system-message", leaveEntry);
      emitRoomState(roomId);
      emitRoomCatalog();
    }
  });
});

server.listen(PORT, () => {
  console.log(`Chat server running on http://localhost:${PORT}`);
});
