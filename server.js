// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// users: [{ id: socket.id, username: 'alex' }]
let users = [];

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // При установке имени пользователя
  socket.on('set_username', (username) => {
    // если пользователь уже был, обновим
    const existing = users.find(u => u.id === socket.id);
    if (existing) existing.username = username;
    else users.push({ id: socket.id, username });

    // отправим обновлённый список всем клиентам
    io.emit('user_list', users);
    console.log('Users:', users);
  });

  // Запрос на приватное сообщение: { to: targetSocketId, message, from }
  socket.on('private_message', (data) => {
    const { to, message, from } = data;
    const payload = {
      fromSocketId: socket.id,
      from,
      message,
      createdAt: new Date().toISOString()
    };

    // отправить получателю (если подключен)
    io.to(to).emit('private_message', payload);
    // также отправить отправителю — чтобы он увидел сообщение в своём окне
    socket.emit('private_message', { ...payload, self: true });
  });

  socket.on('disconnect', () => {
    users = users.filter(u => u.id !== socket.id);
    io.emit('user_list', users);
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
