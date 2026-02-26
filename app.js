// ============================================
// LinguaQuest — Application Logic
// ============================================

// ---- State ----
let currentUser = null;
let currentLang = null;
let currentTopic = null;
let currentCardIndex = 0;
let currentQuizIndex = 0;
let quizQuestions = [];
let quizCorrect = 0;
let quizAnswered = false;
let currentPage = 'auth';

// ---- Helpers ----
function $(id) { return document.getElementById(id); }
function getUsers() { return JSON.parse(localStorage.getItem('lq_users') || '[]'); }
function saveUsers(users) { localStorage.setItem('lq_users', JSON.stringify(users)); }
function getSession() { return JSON.parse(localStorage.getItem('lq_session') || 'null'); }
function saveSession(s) { localStorage.setItem('lq_session', JSON.stringify(s)); }

function getUserData() {
    const users = getUsers();
    const u = users.find(u => u.email === currentUser.email);
    return u || currentUser;
}

function saveUserData(data) {
    const users = getUsers();
    const idx = users.findIndex(u => u.email === data.email);
    if (idx >= 0) users[idx] = data;
    else users.push(data);
    saveUsers(users);
    currentUser = data;
}

function showToast(msg, type = 'info') {
    const container = $('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => { toast.classList.add('toast-out'); setTimeout(() => toast.remove(), 300); }, 3000);
}

function confetti() {
    const colors = ['#f472b6', '#a78bfa', '#fb923c', '#34d399', '#22d3ee', '#facc15'];
    for (let i = 0; i < 50; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = Math.random() * 100 + 'vw';
        piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        piece.style.setProperty('--fall-duration', (2 + Math.random() * 2) + 's');
        piece.style.animationDelay = Math.random() * 0.5 + 's';
        piece.style.width = (6 + Math.random() * 8) + 'px';
        piece.style.height = (6 + Math.random() * 8) + 'px';
        document.body.appendChild(piece);
        setTimeout(() => piece.remove(), 4500);
    }
}

// ---- Auth ----
function showLogin() {
    $('login-form').classList.remove('hidden');
    $('signup-form').classList.add('hidden');
    $('login-error').classList.add('hidden');
}

function showSignup() {
    $('signup-form').classList.remove('hidden');
    $('login-form').classList.add('hidden');
    $('signup-error').classList.add('hidden');
}

function handleLogin() {
    const email = $('login-email').value.trim();
    const pass = $('login-password').value;
    $('login-error').classList.add('hidden');

    if (!email || !pass) {
        $('login-error').textContent = 'Please fill in all fields.';
        $('login-error').classList.remove('hidden');
        return;
    }

    const users = getUsers();
    const user = users.find(u => u.email === email && u.password === pass);
    if (!user) {
        $('login-error').textContent = 'Invalid email or password.';
        $('login-error').classList.remove('hidden');
        return;
    }

    currentUser = user;
    saveSession({ email: user.email });
    updateStreak();
    onLogin();
}

function handleSignup() {
    const name = $('signup-name').value.trim();
    const email = $('signup-email').value.trim();
    const pass = $('signup-password').value;
    const confirm = $('signup-confirm').value;
    $('signup-error').classList.add('hidden');

    if (!name || !email || !pass || !confirm) {
        $('signup-error').textContent = 'Please fill in all fields.';
        $('signup-error').classList.remove('hidden');
        return;
    }
    if (pass.length < 6) {
        $('signup-error').textContent = 'Password must be at least 6 characters.';
        $('signup-error').classList.remove('hidden');
        return;
    }
    if (pass !== confirm) {
        $('signup-error').textContent = 'Passwords do not match.';
        $('signup-error').classList.remove('hidden');
        return;
    }
    const users = getUsers();
    if (users.find(u => u.email === email)) {
        $('signup-error').textContent = 'An account with this email already exists.';
        $('signup-error').classList.remove('hidden');
        return;
    }

    const user = {
        name, email, password: pass,
        points: 0, streak: 0, lessonsCompleted: 0,
        quizScores: [], activeDays: [],
        completedLessons: {}, completedQuizzes: {},
        lastActiveDate: new Date().toDateString(),
        createdAt: Date.now()
    };
    users.push(user);
    saveUsers(users);
    currentUser = user;
    saveSession({ email });
    onLogin();
    showToast('🎉 Welcome to LinguaQuest!', 'success');
}

function logout() {
    currentUser = null;
    localStorage.removeItem('lq_session');
    $('main-nav').classList.add('hidden');
    navigateTo('auth');
    $('login-email').value = '';
    $('login-password').value = '';
    toggleUserMenu(true);
}

function onLogin() {
    $('main-nav').classList.remove('hidden');
    $('avatar-letter').textContent = currentUser.name.charAt(0).toUpperCase();
    $('menu-username').textContent = currentUser.name;
    $('menu-email').textContent = currentUser.email;
    updateNavStats();
    navigateTo('dashboard');
}

function toggleUserMenu(forceClose) {
    const menu = $('user-menu');
    if (forceClose || !menu.classList.contains('hidden')) {
        menu.classList.add('hidden');
    } else {
        menu.classList.remove('hidden');
        setTimeout(() => {
            const close = (e) => { if (!menu.contains(e.target) && e.target !== $('nav-avatar')) { menu.classList.add('hidden'); document.removeEventListener('click', close); } };
            document.addEventListener('click', close);
        }, 0);
    }
}

// ---- Streak ----
function updateStreak() {
    const user = getUserData();
    const today = new Date().toDateString();

    if (!user.activeDays) user.activeDays = [];

    if (user.lastActiveDate) {
        const last = new Date(user.lastActiveDate);
        const now = new Date();
        const diffMs = now.setHours(0, 0, 0, 0) - last.setHours(0, 0, 0, 0);
        const diffDays = diffMs / (1000 * 60 * 60 * 24);

        if (diffDays > 1) {
            user.streak = 0;
        }
    }

    if (user.lastActiveDate !== today) {
        user.streak = (user.streak || 0) + 1;
        if (!user.activeDays.includes(today)) user.activeDays.push(today);
        user.lastActiveDate = today;
        saveUserData(user);
    }
}

function markActive() {
    const user = getUserData();
    const today = new Date().toDateString();
    if (!user.activeDays) user.activeDays = [];
    if (!user.activeDays.includes(today)) {
        user.activeDays.push(today);
    }
    user.lastActiveDate = today;
    saveUserData(user);
    updateNavStats();
}

// ---- Navigation ----
function navigateTo(page, skipAnim) {
    document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
    const target = $('page-' + page);
    if (target) {
        target.classList.remove('hidden');
        if (!skipAnim) {
            target.classList.remove('fade-in');
            void target.offsetWidth;
            target.classList.add('fade-in');
        }
    }

    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const activeLink = document.querySelector(`.nav-link[data-page="${page}"]`);
    if (activeLink) activeLink.classList.add('active');

    currentPage = page;

    if (page === 'dashboard') renderDashboard();
    if (page === 'languages') renderLanguages();
    if (page === 'topics') renderTopics();
    if (page === 'leaderboard') renderLeaderboard();

    window.scrollTo(0, 0);
}

function updateNavStats() {
    if (!currentUser) return;
    const user = getUserData();
    $('nav-streak-count').textContent = user.streak || 0;
    $('nav-points-count').textContent = user.points || 0;
}

// ---- Dashboard ----
function renderDashboard() {
    if (!currentUser) return;
    const user = getUserData();
    const hour = new Date().getHours();
    let greeting = 'Good evening';
    if (hour < 12) greeting = 'Good morning';
    else if (hour < 18) greeting = 'Good afternoon';
    $('dashboard-greeting').textContent = `${greeting}, ${user.name}! 👋`;

    const msgs = ['Keep up the great work 💪', "You're on a roll! 🚀", 'Learning is a journey 🌟', 'Every word counts! 📚'];
    $('dashboard-subtitle').textContent = msgs[Math.floor(Math.random() * msgs.length)];

    $('stat-streak').textContent = user.streak || 0;
    $('stat-points').textContent = user.points || 0;
    $('stat-lessons').textContent = user.lessonsCompleted || 0;

    const scores = user.quizScores || [];
    const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    $('stat-quizzes').textContent = avg + '%';

    renderWeeklyGrid(user);
    renderContinueLearning(user);
    renderAchievements(user);
    updateNavStats();
}

function renderWeeklyGrid(user) {
    const grid = $('weekly-grid');
    grid.innerHTML = '';
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const now = new Date();
    const todayIndex = (now.getDay() + 6) % 7;

    for (let i = 0; i < 7; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - (todayIndex - i));
        const ds = d.toDateString();
        const isActive = (user.activeDays || []).includes(ds);
        const isToday = i === todayIndex;

        const div = document.createElement('div');
        div.className = `week-day${isActive ? ' active' : ''}${isToday ? ' today' : ''}`;
        div.innerHTML = `
            <span class="week-day-name">${days[i]}</span>
            <div class="week-day-indicator">${isActive ? '✓' : ''}</div>
        `;
        grid.appendChild(div);
    }
}

function renderContinueLearning(user) {
    const container = $('continue-learning');
    const completed = user.completedLessons || {};
    const langs = Object.keys(completed);

    if (langs.length === 0) {
        container.innerHTML = `
            <p class="text-muted">Start by choosing a language!</p>
            <button class="btn btn-primary" onclick="navigateTo('languages')" style="margin-top:1rem;">Browse Languages</button>`;
        return;
    }

    container.innerHTML = '';
    langs.slice(0, 3).forEach(langId => {
        const lang = LANGUAGES.find(l => l.id === langId);
        if (!lang) return;
        const topicsDone = Object.keys(completed[langId] || {}).length;
        const totalTopics = Object.keys(TOPICS).length;
        const card = document.createElement('div');
        card.className = 'continue-card';
        card.onclick = () => { currentLang = langId; navigateTo('topics'); };
        card.innerHTML = `
            <div class="continue-card-flag">${lang.flag}</div>
            <div class="continue-card-info">
                <h4>${lang.name}</h4>
                <p>${topicsDone}/${totalTopics} topics completed</p>
            </div>
            <span class="continue-card-arrow">→</span>`;
        container.appendChild(card);
    });
}

function renderAchievements(user) {
    const container = $('recent-achievements');
    const achievements = [];
    if ((user.streak || 0) >= 3) achievements.push({ icon: '🔥', title: '3-Day Streak', desc: 'Practiced 3 days in a row' });
    if ((user.streak || 0) >= 7) achievements.push({ icon: '⚡', title: 'Week Warrior', desc: '7-day streak achieved!' });
    if ((user.lessonsCompleted || 0) >= 1) achievements.push({ icon: '📖', title: 'First Lesson', desc: 'Completed your first lesson' });
    if ((user.lessonsCompleted || 0) >= 10) achievements.push({ icon: '🎓', title: 'Scholar', desc: '10 lessons completed' });
    if ((user.points || 0) >= 100) achievements.push({ icon: '💯', title: 'Century', desc: 'Earned 100 points' });
    if ((user.points || 0) >= 500) achievements.push({ icon: '🌟', title: 'Rising Star', desc: '500 points reached' });
    if ((user.quizScores || []).some(s => s === 100)) achievements.push({ icon: '🏆', title: 'Perfect Score', desc: 'Got 100% on a quiz' });

    if (achievements.length === 0) {
        container.innerHTML = '<p class="text-muted">Complete lessons and quizzes to earn achievements!</p>';
        return;
    }

    container.innerHTML = '';
    achievements.slice(-4).reverse().forEach(a => {
        const div = document.createElement('div');
        div.className = 'achievement-item';
        div.innerHTML = `<span class="achievement-icon">${a.icon}</span><div class="achievement-info"><h4>${a.title}</h4><p>${a.desc}</p></div>`;
        container.appendChild(div);
    });
}

// ---- Languages ----
function renderLanguages() {
    const grid = $('languages-grid');
    grid.innerHTML = '';
    const user = getUserData();

    LANGUAGES.forEach(lang => {
        const completed = user.completedLessons?.[lang.id] || {};
        const topicsDone = Object.keys(completed).length;
        const totalTopics = Object.keys(TOPICS).length;
        const pct = Math.round((topicsDone / totalTopics) * 100);

        const card = document.createElement('div');
        card.className = 'language-card';
        card.style.setProperty('--card-gradient', lang.gradient);
        card.onclick = () => { currentLang = lang.id; navigateTo('topics'); };
        card.innerHTML = `
            <span class="language-flag">${lang.flag}</span>
            <h3 class="language-name">${lang.name}</h3>
            <p class="language-native">${lang.native}</p>
            <p class="language-topics">${Object.keys(TOPICS).length} topics • ${topicsDone} completed</p>
            <div class="language-progress"><div class="language-progress-fill" style="width:${pct}%"></div></div>`;
        grid.appendChild(card);
    });
}

// ---- Topics ----
function renderTopics() {
    if (!currentLang) { navigateTo('languages'); return; }
    const lang = LANGUAGES.find(l => l.id === currentLang);
    $('topics-title').textContent = `${lang.flag} ${lang.name} Topics`;
    $('topics-subtitle').textContent = `Choose a topic to start learning ${lang.name}`;

    const grid = $('topics-grid');
    grid.innerHTML = '';
    const user = getUserData();

    Object.entries(TOPICS).forEach(([id, topic]) => {
        const vocab = VOCAB[currentLang]?.[id];
        if (!vocab) return;

        const lessonDone = user.completedLessons?.[currentLang]?.[id];
        const quizDone = user.completedQuizzes?.[currentLang]?.[id];
        let badge = '';
        if (lessonDone && quizDone) badge = '<span class="topic-badge completed">✓ Done</span>';
        else if (lessonDone) badge = '<span class="topic-badge in-progress">In Progress</span>';

        const card = document.createElement('div');
        card.className = 'topic-card';
        card.innerHTML = `
            ${badge}
            <span class="topic-emoji">${topic.emoji}</span>
            <h3 class="topic-name">${topic.name}</h3>
            <p class="topic-desc">${topic.desc}</p>
            <div class="topic-meta">
                <span>📝 ${vocab.length} words</span>
                <span>⏱ ~${Math.ceil(vocab.length * 0.5)} min</span>
            </div>
            <div class="topic-actions">
                <button class="btn btn-primary" onclick="startLesson('${id}')">📚 Learn</button>
                <button class="btn btn-secondary" onclick="startQuiz('${id}')" ${!lessonDone ? 'disabled title="Complete the lesson first"' : ''}>🎯 Quiz</button>
            </div>`;
        grid.appendChild(card);
    });
}

// ---- Flashcard Lesson ----
function startLesson(topicId) {
    currentTopic = topicId;
    currentCardIndex = 0;
    navigateTo('lesson');
    renderCard();
}

function renderCard() {
    const vocab = VOCAB[currentLang][currentTopic];
    const card = vocab[currentCardIndex];
    const flashcard = $('flashcard');
    flashcard.classList.remove('flipped');

    $('flashcard-front-word').textContent = card.word;
    $('flashcard-back-word').textContent = card.translation;
    $('flashcard-phonetic').textContent = card.phonetic;

    const total = vocab.length;
    $('lesson-counter').textContent = `${currentCardIndex + 1} / ${total}`;
    $('lesson-progress-fill').style.width = ((currentCardIndex + 1) / total * 100) + '%';

    $('btn-prev-card').disabled = currentCardIndex === 0;
    const isLast = currentCardIndex === total - 1;
    $('btn-next-card').textContent = isLast ? '✅ Finish Lesson' : 'Next →';
}

function flipCard() {
    $('flashcard').classList.toggle('flipped');
}

function nextCard() {
    const vocab = VOCAB[currentLang][currentTopic];
    if (currentCardIndex < vocab.length - 1) {
        currentCardIndex++;
        renderCard();
    } else {
        completeLesson();
    }
}

function prevCard() {
    if (currentCardIndex > 0) {
        currentCardIndex--;
        renderCard();
    }
}

function completeLesson() {
    const user = getUserData();
    if (!user.completedLessons) user.completedLessons = {};
    if (!user.completedLessons[currentLang]) user.completedLessons[currentLang] = {};

    const wasNew = !user.completedLessons[currentLang][currentTopic];
    user.completedLessons[currentLang][currentTopic] = true;

    if (wasNew) {
        user.lessonsCompleted = (user.lessonsCompleted || 0) + 1;
        user.points = (user.points || 0) + 20;
        showToast('📚 Lesson completed! +20 points', 'points');
    }

    markActive();
    saveUserData(user);
    updateNavStats();
    navigateTo('topics');
    showToast('✅ You can now take the quiz!', 'success');
}

function exitLesson() {
    navigateTo('topics');
}

// ---- Quiz ----
function startQuiz(topicId) {
    const user = getUserData();
    if (!user.completedLessons?.[currentLang]?.[topicId]) {
        showToast('📚 Complete the lesson first!', 'info');
        return;
    }

    currentTopic = topicId;
    currentQuizIndex = 0;
    quizCorrect = 0;
    quizAnswered = false;

    const vocab = VOCAB[currentLang][currentTopic];
    const shuffled = [...vocab].sort(() => Math.random() - 0.5);
    quizQuestions = shuffled.slice(0, Math.min(5, vocab.length)).map(item => {
        const wrong = vocab.filter(v => v.translation !== item.translation).sort(() => Math.random() - 0.5).slice(0, 3).map(v => v.translation);
        const options = [item.translation, ...wrong].sort(() => Math.random() - 0.5);
        return { word: item.word, correct: item.translation, options };
    });

    navigateTo('quiz');
    renderQuestion();
}

function renderQuestion() {
    const q = quizQuestions[currentQuizIndex];
    quizAnswered = false;

    $('quiz-question-text').textContent = `What is "${q.word}" in ${LANGUAGES.find(l => l.id === currentLang).name}?`;
    $('quiz-counter').textContent = `${currentQuizIndex + 1} / ${quizQuestions.length}`;
    $('quiz-progress-fill').style.width = ((currentQuizIndex + 1) / quizQuestions.length * 100) + '%';

    const container = $('quiz-options');
    container.innerHTML = '';
    $('quiz-feedback').classList.add('hidden');
    $('quiz-container').style.display = '';

    q.options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'quiz-option';
        btn.textContent = opt;
        btn.onclick = () => answerQuestion(opt, btn);
        container.appendChild(btn);
    });
}

function answerQuestion(answer, btn) {
    if (quizAnswered) return;
    quizAnswered = true;

    const q = quizQuestions[currentQuizIndex];
    const isCorrect = answer === q.correct;

    document.querySelectorAll('.quiz-option').forEach(b => {
        b.classList.add('disabled');
        if (b.textContent === q.correct) b.classList.add('correct');
    });

    if (isCorrect) {
        quizCorrect++;
        btn.classList.add('correct');
    } else {
        btn.classList.add('wrong');
    }

    const feedback = $('quiz-feedback');
    const inner = $('quiz-feedback-inner');
    feedback.classList.remove('hidden');
    inner.className = 'quiz-feedback-inner ' + (isCorrect ? 'correct' : 'wrong');
    inner.textContent = isCorrect ? '✅ Correct!' : `❌ The answer was: ${q.correct}`;

    const isLast = currentQuizIndex === quizQuestions.length - 1;
    $('btn-next-question').textContent = isLast ? 'See Results →' : 'Next Question →';
}

function nextQuestion() {
    if (currentQuizIndex < quizQuestions.length - 1) {
        currentQuizIndex++;
        renderQuestion();
    } else {
        completeQuiz();
    }
}

function completeQuiz() {
    const total = quizQuestions.length;
    const pct = Math.round((quizCorrect / total) * 100);
    const pointsEarned = quizCorrect * 10;

    const user = getUserData();
    if (!user.completedQuizzes) user.completedQuizzes = {};
    if (!user.completedQuizzes[currentLang]) user.completedQuizzes[currentLang] = {};
    user.completedQuizzes[currentLang][currentTopic] = pct;

    if (!user.quizScores) user.quizScores = [];
    user.quizScores.push(pct);

    user.points = (user.points || 0) + pointsEarned;
    markActive();
    saveUserData(user);
    updateNavStats();

    // Render results
    navigateTo('quiz-results');

    $('results-percentage').textContent = pct + '%';
    $('results-correct').textContent = quizCorrect;
    $('results-wrong').textContent = total - quizCorrect;
    $('results-points-earned').textContent = '+' + pointsEarned;

    if (pct === 100) {
        $('results-emoji').textContent = '🏆';
        $('results-title').textContent = 'Perfect Score!';
        $('results-subtitle').textContent = 'You nailed every question!';
        confetti();
    } else if (pct >= 80) {
        $('results-emoji').textContent = '🎉';
        $('results-title').textContent = 'Great Job!';
        $('results-subtitle').textContent = "You're really getting it!";
    } else if (pct >= 60) {
        $('results-emoji').textContent = '👍';
        $('results-title').textContent = 'Good Effort!';
        $('results-subtitle').textContent = 'Keep practicing to improve.';
    } else {
        $('results-emoji').textContent = '💪';
        $('results-title').textContent = 'Keep Going!';
        $('results-subtitle').textContent = 'Review the lesson and try again.';
    }

    // Animate circle
    setTimeout(() => {
        const circle = $('results-circle-progress');
        const circumference = 2 * Math.PI * 54;
        const offset = circumference * (1 - pct / 100);
        circle.style.strokeDashoffset = offset;
    }, 100);
}

function retryQuiz() {
    startQuiz(currentTopic);
}

function exitQuiz() {
    navigateTo('topics');
}

// ---- Leaderboard ----
function renderLeaderboard() {
    if (!currentUser) return;
    const user = getUserData();

    // Combine real user with fakes
    const allUsers = [...FAKE_USERS, { name: user.name + ' (You)', points: user.points || 0, streak: user.streak || 0, lessons: user.lessonsCompleted || 0, isCurrentUser: true }];
    allUsers.sort((a, b) => b.points - a.points);

    // Podium (top 3)
    const podium = $('leaderboard-podium');
    podium.innerHTML = '';

    const podiumOrder = [1, 0, 2]; // silver, gold, bronze display order
    podiumOrder.forEach(rank => {
        if (rank >= allUsers.length) return;
        const u = allUsers[rank];
        const medals = ['🥇', '🥈', '🥉'];
        const div = document.createElement('div');
        div.className = 'podium-item';
        div.innerHTML = `
            <div class="podium-rank">${medals[rank]}</div>
            <div class="podium-avatar">${u.name.charAt(0)}</div>
            <div class="podium-name">${u.name}</div>
            <div class="podium-points">⭐ ${u.points}</div>`;
        podium.appendChild(div);
    });

    // List
    const list = $('leaderboard-list');
    list.innerHTML = '';

    allUsers.forEach((u, i) => {
        const row = document.createElement('div');
        row.className = `leaderboard-row${u.isCurrentUser ? ' current-user' : ''}`;
        const colors = [
            'linear-gradient(135deg,#facc15,#f59e0b)',
            'linear-gradient(135deg,#94a3b8,#64748b)',
            'linear-gradient(135deg,#fb923c,#ea580c)',
            'var(--gradient-primary)',
            'linear-gradient(135deg,#f472b6,#a78bfa)',
            'linear-gradient(135deg,#34d399,#22d3ee)',
        ];
        row.innerHTML = `
            <span class="leaderboard-rank">#${i + 1}</span>
            <div class="leaderboard-user">
                <div class="leaderboard-avatar" style="background:${colors[i % colors.length]}">${u.name.charAt(0)}</div>
                <span class="leaderboard-name">${u.name}</span>
            </div>
            <span class="leaderboard-points">⭐ ${u.points}</span>
            <span class="leaderboard-streak">🔥 ${u.streak}</span>`;
        list.appendChild(row);
    });
}

// ---- Init ----
function init() {
    const session = getSession();
    if (session) {
        const users = getUsers();
        const user = users.find(u => u.email === session.email);
        if (user) {
            currentUser = user;
            updateStreak();
            onLogin();
            return;
        }
    }
    navigateTo('auth', true);
}

// Handle enter key on forms
document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        if (!$('login-form').classList.contains('hidden')) handleLogin();
        else if (!$('signup-form').classList.contains('hidden')) handleSignup();
    }
});

// Close user menu on click outside
document.addEventListener('click', (e) => {
    const menu = $('user-menu');
    const avatar = $('nav-avatar');
    if (!menu.classList.contains('hidden') && !menu.contains(e.target) && !avatar.contains(e.target)) {
        menu.classList.add('hidden');
    }
});

init();
