const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

const users = {}; // socketId -> username
const messages = []; // in-memory message history (last 100)
const MAX_USERS = 2;
const ROOM_PASSWORD = process.env.ROOM_PASSWORD || 'changeme';

io.on('connection', (socket) => {
  // Check if room is full
  if (Object.keys(users).length >= MAX_USERS) {
    socket.emit('room-full');
    socket.disconnect(true);
    return;
  }

  socket.on('join', ({ username, password }) => {
    if (password !== ROOM_PASSWORD) {
      socket.emit('wrong-password');
      return;
    }

    const trimmed = username.trim().slice(0, 20);
    if (!trimmed) return;

    users[socket.id] = trimmed;

    // Send existing message history to new user
    socket.emit('history', messages);

    // Notify everyone
    io.emit('user-joined', {
      username: trimmed,
      online: Object.values(users),
    });
  });

  socket.on('message', (text) => {
    const username = users[socket.id];
    if (!username || !text.trim()) return;

    const msg = {
      username,
      text: text.trim().slice(0, 1000),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    messages.push(msg);
    if (messages.length > 100) messages.shift();

    io.emit('message', msg);
  });

  socket.on('typing', (isTyping) => {
    const username = users[socket.id];
    if (!username) return;
    socket.broadcast.emit('typing', { username, isTyping });
  });

  socket.on('disconnect', () => {
    const username = users[socket.id];
    if (username) {
      delete users[socket.id];
      io.emit('user-left', {
        username,
        online: Object.values(users),
      });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Chat app running at http://localhost:${PORT}`);
});
