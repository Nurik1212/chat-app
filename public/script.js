// script.js
const socket = io();

// UI элементы
const usernameInput = document.getElementById('username-input');
const setUsernameBtn = document.getElementById('set-username');
const usersListEl = document.getElementById('users-list');
const searchInput = document.getElementById('search-input');

const chatHeader = document.getElementById('chat-header');
const messagesEl = document.getElementById('messages');
const msgForm = document.getElementById('msg-form');
const msgInput = document.getElementById('msg-input');

let myName = null;
let mySocketId = null;
let users = []; // список от сервера
let currentChat = null; // { id: socketId, username }

// 1) установка имени
setUsernameBtn.addEventListener('click', () => {
  const name = usernameInput.value.trim();
  if (!name) return alert('Введите имя');
  myName = name;
  socket.emit('set_username', myName);
  usernameInput.disabled = true;
  setUsernameBtn.disabled = true;
});

// 2) получить и обновить список пользователей
socket.on('user_list', (list) => {
  // сервер отправляет список всех подключённых пользователей
  users = list;
  // записать собственный socket id, если есть
  // (найдёт элемент с нашим именем и сохранит id)
  const me = users.find(u => u.username === myName);
  if (me) mySocketId = me.id;

  renderUsersList();
});

// 3) рендер списка пользователей
function renderUsersList() {
  const q = (searchInput?.value || '').toLowerCase();
  usersListEl.innerHTML = '';

  users
    .filter(u => u.username && u.username !== myName) // скрыть себя
    .filter(u => u.username.toLowerCase().includes(q)) // фильтр поиска
    .forEach(u => {
      const div = document.createElement('div');
      div.className = 'user-item';
      div.dataset.socketId = u.id;

      const avatar = document.createElement('div');
      avatar.className = 'user-avatar';
      avatar.textContent = u.username[0].toUpperCase();

      const name = document.createElement('div');
      name.className = 'user-name';
      name.textContent = u.username;

      div.appendChild(avatar);
      div.appendChild(name);

      div.addEventListener('click', () => openChatWith(u));
      usersListEl.appendChild(div);
    });
}

// 4) поиск в реальном времени
if (searchInput) {
  searchInput.addEventListener('input', renderUsersList);
}

// 5) открыть чат с пользователем
function openChatWith(user) {
  currentChat = user;
  chatHeader.textContent = `Chat with ${user.username}`;
  messagesEl.innerHTML = ''; // очистим окно сообщений
  // (в этой демо-версии мы не сохраняем историю на сервере,
  // чтобы добавить хранение нужно писать API/БД — позже)
}

// 6) отправка приватного сообщения
msgForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!currentChat) return alert('Выберите пользователя для чата');
  if (!msgInput.value.trim()) return;
  const payload = {
    to: currentChat.id,
    message: msgInput.value.trim(),
    from: myName
  };
  socket.emit('private_message', payload);
  msgInput.value = '';
});

// 7) получение приватного сообщения
socket.on('private_message', (data) => {
  // data: { fromSocketId, from, message, createdAt, self? }
  // если сообщение self=true — это наша копия
  const { fromSocketId, from, message, createdAt, self } = data;

  // определим, в какой чат добавить сообщение:
  // если у нас открыт чат с отправителем или с тем, кому мы писали (self)
  const otherId = self ? fromSocketId : fromSocketId; // одинаково — сервер передаёт fromSocketId
  const otherName = from || (currentChat && currentChat.username);

  // если чат с этим пользователем не открыт — можем подсветить (простая логика)
  if (!currentChat || (currentChat.id !== otherId && !self)) {
    // разрушим простую метку — создаём мини-уведомление в списке пользователей
    const el = usersListEl.querySelector(`[data-socket-id="${otherId}"]`);
    if (el) {
      el.style.fontWeight = '700';
    }
  }

  // если открыт правильный чат — добавляем сообщение в окно
  if (currentChat && (currentChat.id === otherId || self)) {
    appendMessage({
      text: message,
      author: self ? myName : from,
      self: !!self,
      time: createdAt
    });
  }
});

// 8) добавление сообщения в DOM
function appendMessage({ text, author, self, time }) {
  const div = document.createElement('div');
  div.className = 'msg' + (self ? ' self' : '');
  div.innerHTML = `<div>${escapeHtml(text)}</div><div class="meta">${author} • ${formatTime(time)}</div>`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// маленькие утилиты
function formatTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString();
  } catch (e) {
    return '';
  }
}
function escapeHtml(s) {
  if (!s) return '';
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
