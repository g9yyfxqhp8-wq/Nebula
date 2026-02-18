// Firebase SDK imports
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    onAuthStateChanged,
    signOut,
    updateProfile 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { 
    getDatabase, 
    ref, 
    push, 
    onChildAdded, 
    onDisconnect,
    set,
    serverTimestamp,
    query,
    limitToLast,
    onValue
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

// Firebase config - REPLACE WITH YOUR OWN AFTER CREATING PROJECT
const firebaseConfig = {
    apiKey: "AIzaSyBsDmY4r8j_CnIeoOYOUX8pAnFSUW4KZp0",
    authDomain: "nebula-7d9de.firebaseapp.com",
    projectId: "nebula-7d9de",
    storageBucket: "nebula-7d9de.firebasestorage.app",
    messagingSenderId: "946992669944",
    appId: "1:946992669944:web:7ac0e461089f5e3cfec70d",
    databaseURL: "https://nebula-7d9de-default-rtdb.firebaseio.com/"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// DOM Elements
const authScreen = document.getElementById('auth-screen');
const chatScreen = document.getElementById('chat-screen');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authTabs = document.querySelectorAll('.auth-tab');
const messagesContainer = document.getElementById('messages-container');
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const connectionStatus = document.getElementById('connection-status');
const typingIndicator = document.getElementById('typing-indicator');

let currentUser = null;
let messagesRef = null;

// Auth Tab Switching
authTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        authTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        const target = tab.dataset.tab;
        if (target === 'login') {
            loginForm.classList.add('active');
            registerForm.classList.remove('active');
        } else {
            loginForm.classList.remove('active');
            registerForm.classList.add('active');
        }
    });
});

// Register
registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('register-username').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const errorDiv = document.getElementById('register-error');
    
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName: username });
        errorDiv.textContent = '';
    } catch (error) {
        errorDiv.textContent = error.message.replace('Firebase: ', '');
    }
});

// Login
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const errorDiv = document.getElementById('login-error');
    
    try {
        await signInWithEmailAndPassword(auth, email, password);
        errorDiv.textContent = '';
    } catch (error) {
        errorDiv.textContent = error.message.replace('Firebase: ', '');
    }
});

// Logout
document.getElementById('logout-btn').addEventListener('click', () => {
    signOut(auth);
});

// Auth State Observer
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        showChat();
        initChat();
    } else {
        currentUser = null;
        showAuth();
    }
});

function showAuth() {
    authScreen.classList.add('active');
    chatScreen.classList.remove('active');
}

function showChat() {
    authScreen.classList.remove('active');
    chatScreen.classList.add('active');
}

// Initialize Chat
function initChat() {
    // Connection status
    const connectedRef = ref(db, '.info/connected');
    onValue(connectedRef, (snap) => {
        if (snap.val() === true) {
            connectionStatus.textContent = 'Connected';
            connectionStatus.classList.add('connected');
            
            // Set online status
            const userStatusRef = ref(db, `status/${currentUser.uid}`);
            onDisconnect(userStatusRef).set({ online: false, lastSeen: serverTimestamp() });
            set(userStatusRef, { online: true, username: currentUser.displayName });
        } else {
            connectionStatus.textContent = 'Offline';
            connectionStatus.classList.remove('connected');
        }
    });

    // Load messages (last 100)
    messagesRef = query(ref(db, 'messages'), limitToLast(100));
    
    onChildAdded(messagesRef, (snapshot) => {
        const message = snapshot.val();
        displayMessage(message);
    });
}

// Display Message
function displayMessage(message) {
    const isOwn = message.uid === currentUser.uid;
    const messageEl = document.createElement('div');
    messageEl.className = `message ${isOwn ? 'own' : 'other'}`;
    
    const time = new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageEl.innerHTML = `
        <div class="message-header">
            <span class="message-username">${escapeHtml(message.username)}</span>
            <span class="message-time">${time}</span>
        </div>
        <div class="message-text">${escapeHtml(message.text)}</div>
    `;
    
    messagesDiv.appendChild(messageEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Send Message
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

messageInput.addEventListener('input', () => {
    sendBtn.disabled = messageInput.value.trim() === '';
});

function sendMessage() {
    const text = messageInput.value.trim();
    if (!text || !currentUser) return;
    
    const message = {
        uid: currentUser.uid,
        username: currentUser.displayName || 'Anonymous',
        text: text,
        timestamp: Date.now()
    };
    
    push(ref(db, 'messages'), message);
    messageInput.value = '';
    sendBtn.disabled = true;
}

// Utility
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Prevent zoom on double tap
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
        e.preventDefault();
    }
    lastTouchEnd = now;
}, false);
