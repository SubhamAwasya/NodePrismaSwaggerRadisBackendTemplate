// Configuration Constants
const isBackendHost = window.location.port === '3000';
const BACKEND_URL = isBackendHost ? '' : 'http://localhost:3000';
const API_BASE = `${BACKEND_URL}/api/v1`;

// App State
let currentUser = null;
let accessToken = null;
let socket = null;

// DOM Elements
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const unauthView = document.getElementById('unauth-view');
const authView = document.getElementById('auth-view');

const userName = document.getElementById('user-name');
const userEmail = document.getElementById('user-email');
const userRole = document.getElementById('user-role');
const userDbId = document.getElementById('user-db-id');
const activeAuthType = document.getElementById('active-auth-type');

const btnFetchProfile = document.getElementById('btn-fetch-profile');
const btnLogout = document.getElementById('btn-logout');

const socketStatusHeader = document.getElementById('socket-status-header');
const socketRoomInput = document.getElementById('socket-room');
const btnJoinRoom = document.getElementById('btn-join-room');
const consoleLogs = document.getElementById('console-logs');
const btnClearLogs = document.getElementById('btn-clear-logs');

const adminTargetId = document.getElementById('admin-target-id');
const btnAdminRevoke = document.getElementById('btn-admin-revoke');

// Write log message to WebSockets console
const addLog = (message, type = 'system') => {
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  
  const timestamp = document.createElement('span');
  timestamp.className = 'timestamp';
  timestamp.textContent = new Date().toLocaleTimeString();
  
  const text = document.createElement('span');
  text.textContent = message;
  
  entry.appendChild(timestamp);
  entry.appendChild(text);
  consoleLogs.appendChild(entry);
  
  // Auto scroll to bottom
  consoleLogs.scrollTop = consoleLogs.scrollHeight;
};

// Toggle Tabs
tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginForm.classList.remove('hidden');
  registerForm.classList.add('hidden');
});

tabRegister.addEventListener('click', () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
});

// Setup Socket.io Connections
const initSocket = () => {
  if (socket) {
    socket.disconnect();
  }

  addLog('Connecting to WebSockets...', 'system');
  
  const options = {};
  if (accessToken) {
    options.auth = { token: accessToken };
  }

  // Establish connection
  socket = io(BACKEND_URL, options);

  socket.on('connect', () => {
    socketStatusHeader.className = 'socket-badge connected';
    socketStatusHeader.querySelector('.text').textContent = `WebSockets: Connected (${socket.id})`;
    addLog(`WebSockets successfully connected. Socket ID: ${socket.id}`, 'received');

    // Automatically join the user-specific room for real-time forced logouts
    if (currentUser) {
      addLog(`Auto-joining private event channel: "user:${currentUser.id}"`, 'sent');
      socket.emit('join', `user:${currentUser.id}`);
    }
  });

  socket.on('disconnect', () => {
    socketStatusHeader.className = 'socket-badge disconnected';
    socketStatusHeader.querySelector('.text').textContent = 'WebSockets: Disconnected';
    addLog('WebSockets connection disconnected.', 'error');
  });

  socket.on('connect_error', (error) => {
    addLog(`WebSockets connection error: ${error.message}`, 'error');
  });

  socket.on('joined', (data) => {
    addLog(`Server Confirmed: Joined room "${data.room}"`, 'received');
  });

  // Listener for real-time forced logouts from administrators
  socket.on('force-logout', (data) => {
    addLog(`⚠️ Forced Logout: ${data.message}`, 'error');
    alert(`[Forced Logout] ${data.message}`);

    // Invalidate local state
    localStorage.removeItem('refreshToken');
    currentUser = null;
    accessToken = null;

    // Reset views
    authView.classList.add('hidden');
    unauthView.classList.remove('hidden');
    loginForm.reset();
    registerForm.reset();

    if (socket) {
      socket.disconnect();
    }
  });

  // Listener for general messages or errors
  socket.on('message', (message) => {
    addLog(`Received message: ${JSON.stringify(message)}`, 'received');
  });
};

// Join WebSocket Room
btnJoinRoom.addEventListener('click', () => {
  const room = socketRoomInput.value.trim();
  if (!room) return alert('Please enter a room name');
  
  if (!socket || !socket.connected) {
    return alert('Socket is not connected. Connect first.');
  }

  addLog(`Emitting "join" for room "${room}"...`, 'sent');
  socket.emit('join', room);
});

// Clear log console
btnClearLogs.addEventListener('click', () => {
  consoleLogs.innerHTML = '';
  addLog('Console cleared.', 'system');
});

// Helper to determine fetch headers (uses Bearer Token if available, otherwise relies on Cookies)
const getRequestHeaders = () => {
  const headers = {
    'Content-Type': 'application/json'
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }
  return headers;
};

// Helper wrapper for fetch that automatically adds credentials: 'include' and headers
const makeRequest = async (url, options = {}) => {
  options.credentials = 'include';
  options.headers = {
    ...options.headers,
    ...getRequestHeaders()
  };
  return fetch(url, options);
};

// Update UI State after login / profile fetch
const updateAuthState = (user, tokens = null) => {
  currentUser = user;
  if (tokens) {
    accessToken = tokens.access.token;
    localStorage.setItem('refreshToken', tokens.refresh.token);
  }

  // Render view
  unauthView.classList.add('hidden');
  authView.classList.remove('hidden');
  
  userName.textContent = user.name || 'N/A';
  userEmail.textContent = user.email;
  userRole.textContent = user.role;
  userDbId.textContent = user.id;

  // Highlight active authentication type
  if (accessToken) {
    activeAuthType.textContent = 'JWT Bearer Token';
    activeAuthType.style.color = '#6366f1'; // Indigo
  } else {
    activeAuthType.textContent = 'Stateful Session Cookie';
    activeAuthType.style.color = '#06b6d4'; // Cyan
  }
};

// Handle Registration
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const name = document.getElementById('reg-name').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-password').value;

  try {
    const res = await makeRequest(`${API_BASE}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });
    
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Registration failed');

    addLog(`User registered: ${data.data.user.email}`, 'received');
    updateAuthState(data.data.user, data.data.tokens);
    initSocket();
  } catch (err) {
    addLog(`Registration Error: ${err.message}`, 'error');
    alert(err.message);
  }
});

// Handle Login
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  try {
    addLog('Submitting login request...', 'system');
    
    const res = await makeRequest(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Login failed');

    addLog(`Successfully logged in: ${data.data.user.email}`, 'received');
    
    // Choose to simulate session cookie or JWT for testing
    // To test session cookies, we clear accessToken in memory so fetch doesn't send Authorization header
    const confirmJwt = confirm("Use JWT Token? (Select Cancel to test Stateful Session Cookie)");
    
    if (confirmJwt) {
      updateAuthState(data.data.user, data.data.tokens);
    } else {
      accessToken = null; // Clear token, will rely on session cookie connect.sid
      updateAuthState(data.data.user, null);
    }

    initSocket();
  } catch (err) {
    addLog(`Login Error: ${err.message}`, 'error');
    alert(err.message);
  }
});

// Fetch Profile (Verifies session or token auth)
btnFetchProfile.addEventListener('click', async () => {
  try {
    addLog('Fetching profile details...', 'system');
    
    const res = await makeRequest(`${API_BASE}/users/me`);

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch profile');

    addLog(`Profile successfully retrieved: ${JSON.stringify(data.data)}`, 'received');
    alert(`Success! Logged in as: ${data.data.email}`);
  } catch (err) {
    addLog(`Fetch Profile Error: ${err.message}`, 'error');
    alert(`Authentication verification failed: ${err.message}`);
  }
});

// Handle Logout
btnLogout.addEventListener('click', async () => {
  try {
    addLog('Logging out...', 'system');
    
    const refreshToken = localStorage.getItem('refreshToken');
    
    const res = await makeRequest(`${API_BASE}/auth/logout`, {
      method: 'POST',
      body: JSON.stringify({ refreshToken })
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.message || 'Logout failed');
    }

    addLog('Logged out successfully.', 'received');
    localStorage.removeItem('refreshToken');
    currentUser = null;
    accessToken = null;

    // Reset views
    authView.classList.add('hidden');
    unauthView.classList.remove('hidden');
    loginForm.reset();
    registerForm.reset();

    if (socket) {
      socket.disconnect();
    }
  } catch (err) {
    addLog(`Logout Error: ${err.message}`, 'error');
    alert(err.message);
  }
});

// Admin Control: Revoke All Sessions for User
btnAdminRevoke.addEventListener('click', async () => {
  const targetId = adminTargetId.value.trim();
  if (!targetId) return alert('Please input target user database ID');

  try {
    addLog(`Admin requesting session revocation for User ID ${targetId}...`, 'system');
    
    const res = await makeRequest(`${API_BASE}/admin/users/${targetId}/sessions`, {
      method: 'DELETE'
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Revocation request failed');

    addLog(`Admin Success: ${data.message}`, 'received');
    alert(data.message);
  } catch (err) {
    addLog(`Admin Error: ${err.message}`, 'error');
    alert(`Revocation failed: ${err.message}`);
  }
});

// Initial boot logic
addLog('Playground client loaded. Try registering or logging in.', 'system');
initSocket();
