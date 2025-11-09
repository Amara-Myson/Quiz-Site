import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = "https://mffvowwahxmpoxjlweat.supabase.co"; 
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1mZnZvd3dhaHhtcG94amx3ZWF0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA3NDA0NjIsImV4cCI6MjA3NjMxNjQ2Mn0.Z8abJ5uRqvFNloaFLWe9Mb1SSHtf391Gjtyzt1G9Jp4";  
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const CFG = window.EXAM_CONFIG;
const loginPage        = document.getElementById('loginPage');
const examPage         = document.getElementById('examPage');
const loginForm        = document.getElementById('loginForm');
const studentNameInput = document.getElementById('studentName');
const studentPassInput = document.getElementById('studentPassword');
const loginError       = document.getElementById('loginError');
const startBtn         = document.getElementById('startBtn');

const timerDisplay     = document.getElementById('timerDisplay');
const endSessionBtn    = document.getElementById('endSessionBtn');
const examForm         = document.getElementById('examForm');
const questionsWrap    = document.getElementById('questionsContainer');
const submitBtn        = document.getElementById('submitBtn');

// Text labels from config
document.getElementById('appTitle').textContent   = CFG.TEXT.appTitle;
document.getElementById('loginSubtitle').textContent = CFG.TEXT.loginSubtitle;
studentNameInput.placeholder = CFG.TEXT.namePlaceholder;
studentPassInput.placeholder = CFG.TEXT.passwordPlaceholder;
startBtn.textContent         = CFG.TEXT.startButton;
submitBtn.textContent        = CFG.TEXT.submitButton;
endSessionBtn.textContent    = CFG.TEXT.endSessionButton;

//SESSION PERSISTENCE (so refresh doesn't reset timer)
const SESSION_KEY = 'exam_session_v2'; // stores { name, startedAt, durationMs }

let tickInterval = null;

// Basic time helpers
const nowMs   = () => Date.now();
const pad2    = (n) => n.toString().padStart(2, '0');
const mmss    = (sec) => `${pad2(Math.floor(sec/60))}:${pad2(sec%60)}`;

function readSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeSession(obj) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(obj));
}
function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

function showLogin() {
  stopTimer();
  examPage.style.display  = 'none';
  loginPage.style.display = 'flex';
  loginError.hidden = true;
  studentPassInput.value = '';
  studentNameInput.value = '';
}

function showExam() {
  loginPage.style.display = 'none';
  examPage.style.display  = 'flex';
}

function stopTimer() {
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
}

function startTimer(startedAtMs, durationMs) {
  stopTimer();
  const totalSec = Math.floor(durationMs / 1000);

  const draw = () => {
    const elapsedSec  = Math.floor((nowMs() - startedAtMs) / 1000);
    const remainSec   = Math.max(0, totalSec - elapsedSec);
    timerDisplay.textContent = mmss(remainSec);
    if (remainSec <= 0) {
      stopTimer();
      // Auto-submit on timeout
      submitExam(true);
    }
  };

  draw();
  tickInterval = setInterval(draw, 1000);
}

//RENDER QUESTIONS (from config.js)
function renderQuestions() {
  questionsWrap.innerHTML = ''; // clear

  CFG.QUESTIONS.forEach((q, idx) => {
    const qBox = document.createElement('div');
    qBox.className = 'question';

    const qText = document.createElement('p');
    qText.textContent = `${idx + 1}. ${q.text}`;
    qBox.appendChild(qText);

    // Options A-D
    q.options.forEach((optText, optIdx) => {
      const opt = document.createElement('label');
      opt.className = 'option';

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = `q${idx}`;
      radio.value = String(optIdx);

      const span = document.createElement('span');
      span.textContent = ` ${String.fromCharCode(65 + optIdx)}. ${optText}`;

      opt.appendChild(radio);
      opt.appendChild(span);
      qBox.appendChild(opt);
    });

    questionsWrap.appendChild(qBox);
  });
}

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = studentNameInput.value.trim();
  const pass = studentPassInput.value.trim();

  if (!name) {
    loginError.textContent = 'Please enter your full name.';
    loginError.hidden = false;
    return;
  }
  if (pass !== CFG.EXAM_PASSWORD) {
    loginError.textContent = CFG.TEXT.loginError;
    loginError.style = "color:red;"
    loginError.hidden = false;
    return;
  }

  // Either resume existing session or start new one
  const existing = readSession();
  let startedAtMs, durationMs;

  if (existing) {
    // resume
    startedAtMs = existing.startedAt;
    durationMs  = existing.durationMs;
  } else {
    // new session
    startedAtMs = nowMs();
    durationMs  = (CFG.EXAM_MINUTES || 20) * 60 * 1000;
    writeSession({ name, startedAt: startedAtMs, durationMs });
  }

  // Go to exam
  renderQuestions();
  showExam();
  startTimer(startedAtMs, durationMs);
});

//SUBMISSION (manual + auto on timeout)
examForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitExam(false);
});

async function submitExam(fromTimeout) {
  // Read session
  const session = readSession();
  const studentName = session?.name || studentNameInput.value.trim() || 'Unknown';

  // Compute score (unanswered = wrong)
  let score = 0;

  CFG.QUESTIONS.forEach((q, idx) => {
    const picked = document.querySelector(`input[name="q${idx}"]:checked`);
    const pickedIdx = picked ? Number(picked.value) : -1;
    if (pickedIdx === q.answer) {
      score += 1;
    }
  });

  // Save to Supabase
  try {
    const { error } = await supabase
      .from('results')
      .insert([{ name: studentName, score }]);
    if (error) {
      // If something goes wrong, end the session and return to login.
      console.error('Save error:', error);
    }
  } catch (err) {
    console.error('Unexpected save error:', err);
  }

  clearSession();
  showLogin();
}

//END SESSION
endSessionBtn.addEventListener('click', () => {
  clearSession();
  showLogin();
});

(function init() {
  // If a session exists, resume it
  const session = readSession();
  if (session) {
    renderQuestions();
    showExam();
    startTimer(session.startedAt, session.durationMs);
  } else {
    showLogin();
}
})();