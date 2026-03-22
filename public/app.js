const socket = io();

let myUsername = '';
let typingTimer = null;
let isTyping = false;

// Elements
const joinScreen    = document.getElementById('join-screen');
const chatScreen    = document.getElementById('chat-screen');
const joinForm      = document.getElementById('join-form');
const usernameInput  = document.getElementById('username-input');
const passwordInput  = document.getElementById('password-input');
const joinError      = document.getElementById('join-error');
const messagesEl    = document.getElementById('messages');
const messageForm   = document.getElementById('message-form');
const messageInput  = document.getElementById('message-input');
const onlineBadge   = document.getElementById('online-badge');
const typingEl      = document.getElementById('typing-indicator');
const typingText    = document.getElementById('typing-text');

// ── Join ──────────────────────────────────────────────
joinForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = usernameInput.value.trim();
  const password = passwordInput.value;
  if (!name || !password) return;
  myUsername = name;
  socket.emit('join', { username: name, password });
});

socket.on('wrong-password', () => {
  joinError.textContent = 'Incorrect password.';
  joinError.classList.remove('hidden');
  passwordInput.value = '';
  passwordInput.focus();
});

socket.on('room-full', () => {
  joinError.textContent = 'Room is full. Only 2 people can chat at a time.';
  joinError.classList.remove('hidden');
});

// ── Chat events ───────────────────────────────────────
socket.on('history', (msgs) => {
  // Show chat screen first
  joinScreen.classList.add('hidden');
  chatScreen.classList.remove('hidden');
  messageInput.focus();

  msgs.forEach(addMessage);
  scrollToBottom();
});

socket.on('user-joined', ({ username, online }) => {
  updateOnlineBadge(online);
  if (username !== myUsername) {
    addSystemMsg(`${username} joined the chat`);
  }
});

socket.on('user-left', ({ username, online }) => {
  updateOnlineBadge(online);
  addSystemMsg(`${username} left the chat`);
});

socket.on('message', (msg) => {
  addMessage(msg);
  scrollToBottom();
});

socket.on('typing', ({ username, isTyping }) => {
  if (isTyping) {
    typingText.textContent = `${username} is typing...`;
    typingEl.classList.remove('hidden');
  } else {
    typingEl.classList.add('hidden');
  }
});

// ── Send message ──────────────────────────────────────
messageForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;
  socket.emit('message', text);
  messageInput.value = '';
  stopTyping();
});

// ── Typing detection ──────────────────────────────────
messageInput.addEventListener('input', () => {
  if (!isTyping) {
    isTyping = true;
    socket.emit('typing', true);
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(stopTyping, 1500);
});

function stopTyping() {
  if (isTyping) {
    isTyping = false;
    socket.emit('typing', false);
  }
  clearTimeout(typingTimer);
}

// ── DOM helpers ───────────────────────────────────────
function addMessage({ username, text, time }) {
  const isMine = username === myUsername;
  const div = document.createElement('div');
  div.className = `msg ${isMine ? 'mine' : 'theirs'}`;
  div.innerHTML = `
    <div class="msg-meta">
      ${!isMine ? `<span>${escHtml(username)}</span>` : ''}
      <span>${time}</span>
    </div>
    <div class="msg-bubble">${escHtml(text)}</div>
  `;
  messagesEl.appendChild(div);
}

function addSystemMsg(text) {
  const div = document.createElement('div');
  div.className = 'msg-system';
  div.textContent = text;
  messagesEl.appendChild(div);
  scrollToBottom();
}

function updateOnlineBadge(online) {
  const count = online.length;
  onlineBadge.textContent = count === 2
    ? `● ${online.join(' & ')} online`
    : count === 1
    ? `● ${online[0]} online`
    : 'No one online';
}

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
