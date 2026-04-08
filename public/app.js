const socket = io();

const usernameInput = document.getElementById("usernameInput");
const emailInput = document.getElementById("emailInput");
const joinButton = document.getElementById("joinButton");
const statusBanner = document.getElementById("statusBanner");
const messages = document.getElementById("messages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const memberCount = document.getElementById("memberCount");
const onlineBadge = document.getElementById("onlineBadge");
const sideBadge = document.getElementById("sideBadge");
const memberPreview = document.getElementById("memberPreview");
const memberList = document.getElementById("memberList");
const headerMeta = document.getElementById("headerMeta");
const roomHint = document.getElementById("roomHint");
const insightMembers = document.getElementById("insightMembers");
const insightMessages = document.getElementById("insightMessages");
const refreshButton = document.getElementById("refreshButton");
const railItems = Array.from(document.querySelectorAll(".rail-item"));
const mainViews = Array.from(document.querySelectorAll("[data-main-view]"));
const infoViews = Array.from(document.querySelectorAll("[data-info-view]"));
const sidebarViews = Array.from(document.querySelectorAll("[data-sidebar-view]"));
const sidebarCards = Array.from(document.querySelectorAll("[data-sidebar-card]"));
const sidebarPanels = Array.from(document.querySelectorAll("[data-sidebar-panel]"));
const sidebarTips = Array.from(document.querySelectorAll("[data-sidebar-tips]"));
const chatTitle = document.querySelector(".chat-header h2");

const selectedRoomName = document.getElementById("selectedRoomName");
const selectedRoomHint = document.getElementById("selectedRoomHint");
const roomBadge = document.getElementById("roomBadge");
const roomList = document.getElementById("roomList");
const roomCards = document.getElementById("roomCards");
const roomTypeInsight = document.getElementById("roomTypeInsight");
const roomActivityInsight = document.getElementById("roomActivityInsight");
const roomFocusBadge = document.getElementById("roomFocusBadge");
const roomInfoCards = document.getElementById("roomInfoCards");
const roomForm = document.getElementById("roomForm");
const roomNameInput = document.getElementById("roomNameInput");
const roomDescInput = document.getElementById("roomDescInput");

const teamCount = document.getElementById("teamCount");
const teamHint = document.getElementById("teamHint");
const teamBadge = document.getElementById("teamBadge");
const teamList = document.getElementById("teamList");
const teamCards = document.getElementById("teamCards");
const teamInsightActive = document.getElementById("teamInsightActive");
const teamInsightInvites = document.getElementById("teamInsightInvites");
const inviteBadge = document.getElementById("inviteBadge");
const inviteList = document.getElementById("inviteList");
const inviteCards = document.getElementById("inviteCards");
const inviteForm = document.getElementById("inviteForm");
const inviteNameInput = document.getElementById("inviteNameInput");
const inviteEmailInput = document.getElementById("inviteEmailInput");

let joined = false;
let username = "";
let email = "";
let currentRoomId = window.localStorage.getItem("selectedRoomId") || "design";
let rooms = [];
let currentMembers = [];
let invites = [];
const roleAssignments = {};

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getCurrentRoom() {
  return rooms.find((room) => room.id === currentRoomId) || rooms[0] || null;
}

function setCurrentRoomId(roomId) {
  currentRoomId = roomId;
  window.localStorage.setItem("selectedRoomId", roomId);
}

function createAvatar(seed) {
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = seed || "?";
  return avatar;
}

function appendMessage({ type, author, text, timestamp, avatarSeed }) {
  const row = document.createElement("article");
  row.className = `message-row ${type}`.trim();

  if (type !== "self" && type !== "system") {
    row.appendChild(createAvatar(avatarSeed));
  }

  const card = document.createElement("div");
  card.className = "message-card";

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.innerHTML = `<span>${author}</span><span>${formatTime(timestamp)}</span>`;

  const body = document.createElement("p");
  body.className = "message-text";
  body.textContent = text;

  card.append(meta, body);
  row.appendChild(card);

  if (type === "self") {
    row.appendChild(createAvatar(avatarSeed));
  }

  messages.appendChild(row);
}

function renderHistory(history = []) {
  messages.innerHTML = "";

  if (!history.length) {
    messages.innerHTML =
      '<div class="empty-state">No conversation in this room yet. Join and send the first message.</div>';
    insightMessages.textContent = "0";
    return;
  }

  let messageCount = 0;

  history.forEach((entry) => {
    if (entry.kind === "message") {
      messageCount += 1;
      appendMessage({
        type: entry.email === email ? "self" : "",
        author: entry.username,
        text: entry.text,
        timestamp: entry.timestamp,
        avatarSeed: entry.avatarSeed
      });
      return;
    }

    appendMessage({
      type: "system",
      author: "System",
      text: entry.text,
      timestamp: entry.timestamp,
      avatarSeed: "S"
    });
  });

  insightMessages.textContent = String(messageCount);
  messages.scrollTop = messages.scrollHeight;
}

function setJoinedState(isJoined) {
  joined = isJoined;
  usernameInput.disabled = isJoined;
  emailInput.disabled = isJoined;
  joinButton.disabled = isJoined;
  messageInput.disabled = !isJoined;
  sendButton.disabled = !isJoined;

  const room = getCurrentRoom();
  const roomName = room ? room.name : "selected room";
  statusBanner.textContent = isJoined
    ? `Connected as ${username} (${email}) in ${roomName}`
    : `Selected room: ${roomName}. Enter your details to join.`;
}

function switchView(view) {
  railItems.forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  mainViews.forEach((node) => node.classList.toggle("hidden", node.dataset.mainView !== view));
  infoViews.forEach((node) => node.classList.toggle("hidden", node.dataset.infoView !== view));
  sidebarViews.forEach((node) => node.classList.toggle("hidden", node.dataset.sidebarView !== view));
  sidebarCards.forEach((node) => node.classList.toggle("hidden", node.dataset.sidebarCard !== view));
  sidebarPanels.forEach((node) => node.classList.toggle("hidden", node.dataset.sidebarPanel !== view));
  sidebarTips.forEach((node) => node.classList.toggle("hidden", node.dataset.sidebarTips !== view));
}

function updateRoomHeader() {
  const room = getCurrentRoom();

  if (!room) {
    return;
  }

  chatTitle.textContent = room.name;
  selectedRoomName.textContent = room.name;
  selectedRoomHint.textContent = room.description;
  roomTypeInsight.textContent = room.type;
  roomActivityInsight.textContent = room.activity;
  roomFocusBadge.textContent = room.focus;
  roomHint.textContent = joined
    ? `You are working in ${room.name}. Messages, joins, and leaves are stored for this room.`
    : `Choose ${room.name} and join the room to start chatting live with the team.`;
}

function renderRooms() {
  const currentRoom = getCurrentRoom();

  roomBadge.textContent = `${rooms.length} rooms`;
  updateRoomHeader();

  roomList.innerHTML = rooms
    .map(
      (room) => `
        <button class="member-card room-select ${room.id === currentRoomId ? "selected" : ""}" type="button" data-room-id="${room.id}">
          <div class="avatar">${room.name.charAt(0)}</div>
          <div>
            <div class="member-name">${room.name}</div>
            <div class="member-email">${room.onlineCount} online · ${room.type}</div>
          </div>
        </button>
      `
    )
    .join("");

  roomCards.innerHTML = rooms
    .map(
      (room) => `
        <article class="surface-card ${room.id === currentRoomId ? "selected" : ""}">
          <span class="badge">${room.type}</span>
          <h3>${room.name}</h3>
          <p>${room.description}</p>
          <div class="mini-note">${room.onlineCount} online · ${room.historyCount} saved events</div>
          <div class="card-actions">
            <button type="button" data-room-id="${room.id}">Go to chat</button>
          </div>
        </article>
      `
    )
    .join("");

  if (currentRoom) {
    roomInfoCards.innerHTML = `
      <article class="surface-card">
        <strong>Primary focus</strong>
        <p>${currentRoom.focus} work is highlighted in this room.</p>
      </article>
      <article class="surface-card">
        <strong>History saved</strong>
        <p>Join events, leave events, and conversation logs are stored for ${currentRoom.name}.</p>
      </article>
      <article class="surface-card">
        <strong>Online now</strong>
        <p>${currentRoom.onlineCount} participant(s) are currently active in this room.</p>
      </article>
    `;
  }
}

function renderMembers(members) {
  currentMembers = members;
  const count = members.length;
  memberCount.textContent = `${count} member${count === 1 ? "" : "s"} online`;
  onlineBadge.textContent = `${count} online`;
  sideBadge.textContent = `${count} online`;
  headerMeta.textContent = `${count} member${count === 1 ? "" : "s"} online in this room`;
  insightMembers.textContent = String(count);
  teamCount.textContent = `${count} people listed`;
  teamBadge.textContent = `${count} people`;
  teamInsightActive.textContent = String(count);
  teamHint.textContent =
    count > 0 ? "Active room members are mirrored into the team view." : "Your active room members appear here automatically.";

  const content = members.length
    ? members
        .map(
          (member) => `
            <article class="member-card">
              <div class="avatar">${member.avatarSeed}</div>
              <div>
                <div class="member-name">${member.username}</div>
                <div class="member-email">${member.email}</div>
              </div>
            </article>
          `
        )
        .join("")
    : `<div class="empty-state">No one is active in this room yet.</div>`;

  memberPreview.innerHTML = content;
  memberList.innerHTML = content;
  teamList.innerHTML = content;
  renderTeamCards();
}

function renderTeamCards() {
  const emptyMarkup = `<div class="empty-state">No active members yet. Join the chat to build the team roster.</div>`;

  teamCards.innerHTML = currentMembers.length
    ? currentMembers
        .map((member) => {
          const role = roleAssignments[member.email] || "Member";

          return `
            <article class="surface-card">
              <div class="member-card">
                <div class="avatar">${member.avatarSeed}</div>
                <div>
                  <div class="member-name">${member.username}</div>
                  <div class="member-email">${member.email}</div>
                </div>
              </div>
              <strong>Role: ${role}</strong>
              <div class="card-actions">
                <button type="button" class="ghost-button" data-role-email="${member.email}" data-role="Developer">Developer</button>
                <button type="button" class="ghost-button" data-role-email="${member.email}" data-role="DevOps">DevOps</button>
                <button type="button" class="ghost-button" data-role-email="${member.email}" data-role="Presenter">Presenter</button>
              </div>
            </article>
          `;
        })
        .join("")
    : emptyMarkup;
}

function renderInvites() {
  const count = invites.length;
  inviteBadge.textContent = `${count} draft${count === 1 ? "" : "s"}`;
  teamInsightInvites.textContent = String(count);

  const emptyMarkup = `<div class="empty-state">No invite drafts yet. Create one from the team page.</div>`;
  const inviteMarkup = invites.length
    ? invites
        .map(
          (invite) => `
            <article class="member-card">
              <div class="avatar">${invite.name.charAt(0).toUpperCase()}</div>
              <div>
                <div class="member-name">${invite.name}</div>
                <div class="member-email">${invite.email}</div>
              </div>
            </article>
          `
        )
        .join("")
    : emptyMarkup;

  inviteList.innerHTML = inviteMarkup;
  inviteCards.innerHTML = invites.length
    ? invites
        .map(
          (invite) => `
            <article class="surface-card">
              <span class="badge">Invite</span>
              <h3>${invite.name}</h3>
              <p>${invite.email}</p>
              <div class="mini-note">Drafted for class demo collaboration.</div>
            </article>
          `
        )
        .join("")
    : emptyMarkup;
}

function goToRoomChat(roomId) {
  setCurrentRoomId(roomId);
  switchView("chat");
  renderRooms();
  renderMembers([]);
  renderHistory([]);
  setJoinedState(joined);

  if (joined) {
    socket.emit("switch-room", { roomId });
  }
}

joinButton.addEventListener("click", () => {
  const enteredName = usernameInput.value.trim();
  const enteredEmail = emailInput.value.trim().toLowerCase();

  if (!enteredName) {
    statusBanner.textContent = "Enter your name to join the chat";
    usernameInput.focus();
    return;
  }

  if (!enteredEmail) {
    statusBanner.textContent = "Enter your email to join the chat";
    emailInput.focus();
    return;
  }

  username = enteredName.slice(0, 24);
  email = enteredEmail;
  const selectedRoom = getCurrentRoom();

  if (!selectedRoom) {
    statusBanner.textContent = "Room list is still loading. Please wait a moment and try again.";
    return;
  }

  socket.emit("join-chat", {
    username,
    email,
    roomId: selectedRoom.id
  });
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!joined) {
    return;
  }

  const text = messageInput.value.trim();

  if (!text) {
    return;
  }

  socket.emit("chat-message", text);
  messageInput.value = "";
  messageInput.focus();
});

roomForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = roomNameInput.value.trim();
  const description = roomDescInput.value.trim();

  if (!name || !description) {
    statusBanner.textContent = "Enter both room name and description.";
    return;
  }

  socket.emit("create-room", { name, description });
});

inviteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = inviteNameInput.value.trim();
  const inviteEmail = inviteEmailInput.value.trim().toLowerCase();

  if (!name || !inviteEmail) {
    return;
  }

  invites.unshift({ id: crypto.randomUUID(), name, email: inviteEmail });
  inviteNameInput.value = "";
  inviteEmailInput.value = "";
  renderInvites();
});

refreshButton.addEventListener("click", () => {
  window.location.reload();
});

railItems.forEach((item) => {
  item.addEventListener("click", () => switchView(item.dataset.view));
});

document.addEventListener("click", (event) => {
  const roomButton = event.target.closest("[data-room-id]");
  if (roomButton) {
    goToRoomChat(roomButton.dataset.roomId);
    return;
  }

  const roleButton = event.target.closest("[data-role-email]");
  if (roleButton) {
    roleAssignments[roleButton.dataset.roleEmail] = roleButton.dataset.role;
    renderTeamCards();
  }
});

socket.on("connect", () => {
  setJoinedState(joined);
});

socket.on("disconnect", () => {
  statusBanner.textContent = "Disconnected from server";
  setJoinedState(false);
  username = "";
  email = "";
  renderMembers([]);
});

socket.on("room-catalog", ({ rooms: nextRooms }) => {
  rooms = nextRooms;
  const storedRoomId = window.localStorage.getItem("selectedRoomId");

  if (!rooms.find((room) => room.id === currentRoomId) && storedRoomId && rooms.find((room) => room.id === storedRoomId)) {
    setCurrentRoomId(storedRoomId);
  }

  if (!rooms.find((room) => room.id === currentRoomId) && rooms[0]) {
    setCurrentRoomId(rooms[0].id);
  }

  renderRooms();
  setJoinedState(joined);
});

socket.on("create-room-success", ({ roomId }) => {
  roomNameInput.value = "";
  roomDescInput.value = "";
  setCurrentRoomId(roomId);
  switchView("rooms");
  statusBanner.textContent = "Room created successfully. Open it to start chatting.";
});

socket.on("create-room-error", (errorMessage) => {
  statusBanner.textContent = errorMessage;
});

socket.on("join-success", ({ member }) => {
  username = member.username;
  email = member.email;
  setJoinedState(true);
});

socket.on("join-error", (errorMessage) => {
  setJoinedState(false);
  statusBanner.textContent = errorMessage;
});

socket.on("room-joined", ({ room }) => {
  setCurrentRoomId(room.id);
  updateRoomHeader();
  setJoinedState(true);
});

socket.on("room-history", ({ roomId, history }) => {
  if (roomId !== currentRoomId) {
    return;
  }

  renderHistory(history);
});

socket.on("room-state", ({ roomId, members }) => {
  if (roomId !== currentRoomId) {
    return;
  }

  renderMembers(members);
});

socket.on("system-message", (entry) => {
  if (!joined) {
    return;
  }

  appendMessage({
    type: "system",
    author: "System",
    text: entry.text,
    timestamp: entry.timestamp,
    avatarSeed: "S"
  });
  messages.scrollTop = messages.scrollHeight;
});

socket.on("chat-message", (entry) => {
  appendMessage({
    type: entry.email === email ? "self" : "",
    author: entry.username,
    text: entry.text,
    timestamp: entry.timestamp,
    avatarSeed: entry.avatarSeed
  });

  const currentCount = Number.parseInt(insightMessages.textContent || "0", 10) || 0;
  insightMessages.textContent = String(currentCount + 1);
  messages.scrollTop = messages.scrollHeight;
});

renderMembers([]);
renderHistory([]);
renderInvites();
switchView("chat");
