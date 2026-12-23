import './styles.css';
import {
  CURIOSITIES,
  SUBJECTS,
  getItem,
  itemForDate,
  itemNumberForDate,
  todayKey,
  addDaysKey,
  isValidDateKey,
  formatDateLong,
  subjectInfo,
} from './data/curiosities.js';
import * as store from './lib/store.js';
import { createVideoPlayer } from './lib/player.js';

const app = document.getElementById('app');
let player = null;
let toastTimer = 0;
let exploreQuery = '';
let exploreSubject = 'Tutte';

const NAV_ITEMS = [
  { id: 'oggi', href: '#/oggi', icon: '🎬', label: 'Oggi' },
  { id: 'esplora', href: '#/esplora', icon: '🧭', label: 'Esplora' },
  { id: 'preferiti', href: '#/preferiti', icon: '⭐', label: 'Preferiti' },
  { id: 'profilo', href: '#/profilo', icon: '👤', label: 'Profilo' },
];

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function norm(value) {
  return String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [part, ...rest] = raw.split('/');
  const arg = rest.join('/');
  if (part === 'giorno') return { name: 'giorno', date: arg };
  if (part === 'esplora') return { name: 'esplora' };
  if (part === 'preferiti') return { name: 'preferiti' };
  if (part === 'profilo') return { name: 'profilo' };
  if (part === 'curiosita') return { name: 'curiosita', id: decodeURIComponent(arg || '') };
  return { name: 'oggi' };
}

function activeNav(route) {
  if (route.name === 'esplora' || route.name === 'curiosita') return 'esplora';
  if (route.name === 'preferiti') return 'preferiti';
  if (route.name === 'profilo') return 'profilo';
  return 'oggi';
}

function headerHtml(route) {
  const user = store.getCurrentUser();
  const active = activeNav(route);
  const navLinks = NAV_ITEMS.map(
    (n) =>
      `<a class="nav-link${active === n.id ? ' is-active' : ''}" href="${n.href}"${
        active === n.id ? ' aria-current="page"' : ''
      }><span aria-hidden="true">${n.icon}</span>${n.label}</a>`
  ).join('');
  const chip = user
    ? `<span class="avatar" aria-hidden="true">${esc((user.name || user.username).charAt(0).toUpperCase())}</span><span class="account-name">${esc(
        user.name.split(' ')[0]
      )}</span>`
    : `<span class="avatar guest" aria-hidden="true">👤</span><span class="account-name">Accedi</span>`;
  return `
    <header class="topbar">
      <div class="topbar-inner container">
        <a class="brand" href="#/oggi" aria-label="Curiosità30Secondi, homepage">
          <span class="brand-mark" aria-hidden="true">▶</span>
          <span class="brand-text"><strong>Curiosità<span>30</span>Secondi</strong><small>una curiosità al giorno, in 30 secondi</small></span>
        </a>
        <nav class="mainnav" aria-label="Navigazione principale">${navLinks}</nav>
        <a class="account-chip" href="#/profilo" aria-label="${user ? 'Profilo di ' + esc(user.name) : 'Accedi o crea un account'}">${chip}</a>
      </div>
    </header>
  `;
}

function bottomNavHtml(route) {
  const active = activeNav(route);
  const links = NAV_ITEMS.map(
    (n) =>
      `<a class="bottom-link${active === n.id ? ' is-active' : ''}" href="${n.href}"${
        active === n.id ? ' aria-current="page"' : ''
      }><span class="bottom-icon" aria-hidden="true">${n.icon}</span><span>${n.label}</span></a>`
  ).join('');
  return `<nav class="bottomnav" aria-label="Navigazione mobile">${links}</nav>`;
}

function detailHtml(item, { isToday, dateLabel }) {
  const info = subjectInfo(item.subject);
  const data = store.getData();
  const fav = data.favorites.includes(item.id);
  const quiz = item.quiz;
  const letters = ['A', 'B', 'C', 'D'];
  const options = quiz.options
    .map(
      (opt, i) => `
        <button type="button" class="quiz-option" data-index="${i}">
          <span class="opt-letter">${letters[i]}</span><span class="opt-text">${esc(opt)}</span><span class="opt-mark" aria-hidden="true"></span>
        </button>`
    )
    .join('');

  return `
    <article class="detail" data-subject="${esc(item.subject)}">
      <div class="detail-head">
        <div class="detail-emoji" data-subject="${esc(item.subject)}" aria-hidden="true">${esc(item.emoji)}</div>
        <div class="detail-headtext">
          <div class="badges">
            <span class="subject-chip" data-subject="${esc(item.subject)}">${info.icon} ${esc(item.subject)}</span>
            ${isToday ? '<span class="today-chip">✨ Di oggi</span>' : `<span class="today-chip archive">📅 ${esc(dateLabel || 'Archivio')}</span>`}
          </div>
          <h1>${esc(item.title)}</h1>
          <p class="hook">${esc(item.hook)}</p>
        </div>
      </div>

      <div id="player-slot" class="player-slot"></div>

      <div class="action-row">
        <button type="button" class="btn fav-btn${fav ? ' is-fav' : ''}" id="fav-btn" data-testid="favorite-button" aria-pressed="${fav}">
          <span class="fav-icon" aria-hidden="true">${fav ? '★' : '☆'}</span><span class="fav-label">${fav ? 'Nei preferiti' : 'Aggiungi ai preferiti'}</span>
        </button>
        <button type="button" class="btn ghost" id="share-btn" data-testid="share-button"><span aria-hidden="true">🔗</span> Condividi</button>
        <span class="detail-meta">⏱ 30 secondi · 🧠 quiz incluso</span>
      </div>

      <div class="tabs" role="tablist" aria-label="Spiegazione, quiz e scuola">
        <button type="button" class="tab is-active" role="tab" id="tab-spiegazione" aria-selected="true" aria-controls="panel-spiegazione" data-tab="spiegazione">📖 Spiegazione</button>
        <button type="button" class="tab" role="tab" id="tab-quiz" aria-selected="false" aria-controls="panel-quiz" data-tab="quiz" tabindex="-1">🧠 Quiz</button>
        <button type="button" class="tab" role="tab" id="tab-scuola" aria-selected="false" aria-controls="panel-scuola" data-tab="scuola" tabindex="-1">🎓 Per la scuola</button>
      </div>

      <section class="tab-panel" id="panel-spiegazione" role="tabpanel" aria-labelledby="tab-spiegazione" data-panel="spiegazione">
        <h2>In parole semplici</h2>
        ${item.summary.map((p) => `<p>${esc(p)}</p>`).join('')}
        <div class="fact-box">
          <div class="fact-label">💡 Lo sapevi?</div>
          <p>${esc(item.fact)}</p>
        </div>
      </section>

      <section class="tab-panel" id="panel-quiz" role="tabpanel" aria-labelledby="tab-quiz" data-panel="quiz" hidden>
        <div class="quiz" data-testid="quiz">
          <div class="quiz-kicker">Mettiti alla prova</div>
          <h2>${esc(quiz.q)}</h2>
          <div class="quiz-options" role="group" aria-label="Scegli una risposta">${options}</div>
          <div class="quiz-feedback" data-testid="quiz-feedback" role="status" hidden></div>
          <button type="button" class="btn ghost" id="quiz-retry" hidden>↺ Riprova</button>
          <p class="quiz-note">Rispondi senza rileggere la spiegazione. Poi controlla e confronta con i compagni.</p>
        </div>
      </section>

      <section class="tab-panel" id="panel-scuola" role="tabpanel" aria-labelledby="tab-scuola" data-panel="scuola" hidden>
        <h2>Per la scuola</h2>
        <p>${esc(item.school)}</p>
        <h3>Parole da ricordare</h3>
        <dl class="glossary">
          ${item.glossary
            .map((g) => `<div class="glossary-item"><dt>${esc(g.term)}</dt><dd>${esc(g.def)}</dd></div>`)
            .join('')}
        </dl>
        <div class="school-tip">
          <strong>Idea per una lezione:</strong> guarda il video una volta, rispondi al quiz e confronta le risposte con un compagno. Poi rileggi la spiegazione e racconta la curiosità con parole tue, in tre frasi.
        </div>
      </section>
    </article>
  `;
}

function bindDetail(item, { contextDateKey }) {
  const slot = document.getElementById('player-slot');
  const watchedDate = contextDateKey || todayKey();
  if (player) {
    player.destroy();
    player = null;
  }
  player = createVideoPlayer(slot, item, {
    onWatched: () => {
      const isNew = store.markWatched(item.id, watchedDate);
      if (isNew) toast('Video completato! +2 punti');
    },
  });

  // Preferiti
  const favBtn = document.getElementById('fav-btn');
  favBtn?.addEventListener('click', () => {
    const added = store.toggleFavorite(item.id, todayKey());
    favBtn.classList.toggle('is-fav', added);
    favBtn.setAttribute('aria-pressed', String(added));
    favBtn.querySelector('.fav-icon').textContent = added ? '★' : '☆';
    favBtn.querySelector('.fav-label').textContent = added ? 'Nei preferiti' : 'Aggiungi ai preferiti';
    toast(added ? 'Aggiunto ai preferiti' : 'Rimosso dai preferiti');
  });

  // Condividi
  document.getElementById('share-btn')?.addEventListener('click', async () => {
    const url = location.href;
    const shareData = { title: `${item.title} · Curiosità30Secondi`, text: item.hook, url };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(url);
        toast('Link copiato negli appunti');
      }
    } catch {
      toast('Copia il link dalla barra del browser.');
    }
  });

  // Schede
  const tabs = [...document.querySelectorAll('.tab')];
  const panels = [...document.querySelectorAll('.tab-panel')];
  function selectTab(name) {
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p) => {
      p.hidden = p.dataset.panel !== name;
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab.dataset.tab));
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus();
      selectTab(tabs[next].dataset.tab);
    });
  });

  // Quiz
  const quiz = item.quiz;
  const optionBtns = [...document.querySelectorAll('.quiz-option')];
  const feedback = document.querySelector('[data-testid="quiz-feedback"]');
  const retryBtn = document.getElementById('quiz-retry');

  function resolveQuiz(chosen, { save }) {
    optionBtns.forEach((btn) => {
      const i = Number(btn.dataset.index);
      btn.disabled = true;
      btn.classList.remove('is-correct', 'is-wrong');
      if (i === quiz.correct) {
        btn.classList.add('is-correct');
        btn.querySelector('.opt-mark').textContent = '✓';
      }
      if (i === chosen && chosen !== quiz.correct) {
        btn.classList.add('is-wrong');
        btn.querySelector('.opt-mark').textContent = '✕';
      }
    });
    const isCorrect = chosen === quiz.correct;
    feedback.hidden = false;
    feedback.classList.toggle('is-correct', isCorrect);
    feedback.classList.toggle('is-wrong', !isCorrect);
    feedback.innerHTML = `<strong>${isCorrect ? '✅ Esatto!' : '❌ Non proprio.'}</strong> <span>${
      isCorrect ? '' : `La risposta giusta è ${['A', 'B', 'C', 'D'][quiz.correct]}. `
    }${esc(quiz.explain)}</span>`;
    retryBtn.hidden = false;
    if (save) {
      store.saveQuizResult(item.id, isCorrect, chosen, todayKey());
      toast(isCorrect ? 'Quiz superato! +10 punti' : 'Quiz registrato: riprova quando vuoi');
    }
  }

  optionBtns.forEach((btn) => {
    btn.addEventListener('click', () => resolveQuiz(Number(btn.dataset.index), { save: true }));
  });

  retryBtn.addEventListener('click', () => {
    optionBtns.forEach((btn) => {
      btn.disabled = false;
      btn.classList.remove('is-correct', 'is-wrong');
      btn.querySelector('.opt-mark').textContent = '';
    });
    feedback.hidden = true;
    feedback.innerHTML = '';
    retryBtn.hidden = true;
  });

  const saved = store.getData().quizzes[item.id];
  if (saved && typeof saved.chosen === 'number') resolveQuiz(saved.chosen, { save: false });
}

function cardHtml(item, favorites) {
  const info = subjectInfo(item.subject);
  const fav = favorites.includes(item.id);
  return `
    <article class="card" data-subject="${esc(item.subject)}" data-id="${esc(item.id)}">
      <a class="card-link" href="#/curiosita/${encodeURIComponent(item.id)}">
        <div class="card-cover" data-subject="${esc(item.subject)}">
          <span class="card-orb" aria-hidden="true"></span>
          <span class="card-emoji" aria-hidden="true">${esc(item.emoji)}</span>
          <span class="card-subject">${info.icon} ${esc(item.subject)}</span>
        </div>
        <div class="card-body">
          <h3>${esc(item.title)}</h3>
          <p>${esc(item.short)}</p>
          <span class="card-cta">Guarda in 30 secondi <span aria-hidden="true">→</span></span>
        </div>
      </a>
      <button type="button" class="card-fav${fav ? ' is-fav' : ''}" data-fav="${esc(item.id)}" aria-pressed="${fav}" aria-label="${
        fav ? 'Togli dai preferiti' : 'Aggiungi ai preferiti'
      }: ${esc(item.title)}">${fav ? '★' : '☆'}</button>
    </article>
  `;
}

function bindCardFavorites(grid, { rerenderOnRemove = false } = {}) {
  grid.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-fav]');
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    const id = btn.dataset.fav;
    const added = store.toggleFavorite(id, todayKey());
    btn.classList.toggle('is-fav', added);
    btn.setAttribute('aria-pressed', String(added));
    btn.textContent = added ? '★' : '☆';
    const card = btn.closest('.card');
    const title = card?.querySelector('h3')?.textContent || 'Curiosità';
    btn.setAttribute('aria-label', `${added ? 'Togli dai preferiti' : 'Aggiungi ai preferiti'}: ${title}`);
    toast(added ? 'Aggiunto ai preferiti' : 'Rimosso dai preferiti');
    if (rerenderOnRemove && !added) render();
  });
}

function viewDay(route) {
  const today = todayKey();
  let key = route.name === 'giorno' && isValidDateKey(route.date) ? route.date : today;
  if (key > today) key = today;
  const isToday = key === today;
  const item = itemForDate(key);
  const num = itemNumberForDate(key);
  const prevKey = addDaysKey(key, -1);
  const nextKey = addDaysKey(key, 1);
  const dateLabel = formatDateLong(key);

  const view = document.getElementById('view');
  view.innerHTML = `
    <section class="day-bar" aria-label="Curiosità del giorno">
      <button type="button" class="day-nav" id="prev-day" aria-label="Giorno precedente" data-testid="prev-day">←</button>
      <div class="day-title">
        <span class="eyebrow">${isToday ? '✨ La curiosità di oggi' : '📅 Curiosità del giorno'}</span>
        <div class="day-date" data-testid="day-date">${esc(dateLabel)}</div>
        <div class="day-num">Curiosità n. ${num} di ${CURIOSITIES.length}${isToday ? ' · torna domani per la prossima' : ''}</div>
      </div>
      <button type="button" class="day-nav" id="next-day" aria-label="Giorno successivo" data-testid="next-day"${
        isToday ? ' disabled' : ''
      }>→</button>
    </section>
    ${detailHtml(item, { isToday, dateLabel: isToday ? 'Oggi' : 'Archivio' })}
    ${
      isToday
        ? ''
        : `<div class="day-return"><a class="btn ghost" href="#/oggi">Vai alla curiosità di oggi →</a></div>`
    }
  `;
  document.getElementById('prev-day').addEventListener('click', () => {
    location.hash = `#/giorno/${prevKey}`;
  });
  document.getElementById('next-day').addEventListener('click', () => {
    if (!isToday) location.hash = `#/giorno/${nextKey}`;
  });
  bindDetail(item, { contextDateKey: key });
}

function viewDetail(route) {
  const item = getItem(route.id);
  const view = document.getElementById('view');
  if (!item) {
    view.innerHTML = `
      <div class="empty">
        <div class="empty-emoji" aria-hidden="true">🔍</div>
        <h1>Curiosità non trovata</h1>
        <p>Forse il link è sbagliato. Torna all’archivio e scegline un’altra.</p>
        <a class="btn primary" href="#/esplora">Vai all’archivio</a>
      </div>`;
    return;
  }
  const data = store.getData();
  const fav = data.favorites.includes(item.id);
  view.innerHTML = `
    <div class="back-row"><a class="back-link" href="#/esplora">← Torna all’archivio</a>${
      fav ? '<span class="mini-fav" aria-hidden="true">★ nei preferiti</span>' : ''
    }</div>
    ${detailHtml(item, { isToday: false, dateLabel: 'Archivio' })}
  `;
  bindDetail(item, { contextDateKey: todayKey() });
}

function renderExploreGrid() {
  const grid = document.getElementById('grid');
  const countEl = document.getElementById('result-count');
  if (!grid) return;
  const data = store.getData();
  const q = norm(exploreQuery.trim());
  const filtered = CURIOSITIES.filter((item) => {
    if (exploreSubject !== 'Tutte' && item.subject !== exploreSubject) return false;
    if (!q) return true;
    const haystack = norm(
      [item.title, item.short, item.hook, item.subject, ...item.summary, ...item.glossary.map((g) => g.term)].join(' ')
    );
    return q.split(/\s+/).every((word) => haystack.includes(word));
  });
  countEl.textContent =
    filtered.length === CURIOSITIES.length
      ? `${CURIOSITIES.length} curiosità da scoprire`
      : `${filtered.length} ${filtered.length === 1 ? 'curiosità trovata' : 'curiosità trovate'} su ${CURIOSITIES.length}`;
  grid.innerHTML = filtered.length
    ? filtered.map((item) => cardHtml(item, data.favorites)).join('')
    : `<div class="empty wide">
        <div class="empty-emoji" aria-hidden="true">🤔</div>
        <h2>Nessun risultato</h2>
        <p>Prova con un’altra parola o scegli “Tutte” le materie.</p>
      </div>`;
}

function viewExplore() {
  const view = document.getElementById('view');
  const subjects = ['Tutte', ...Object.keys(SUBJECTS)];
  view.innerHTML = `
    <section class="page-head">
      <span class="eyebrow">🧭 Archivio</span>
      <h1>Esplora le curiosità</h1>
      <p>${CURIOSITIES.length} curiosità spiegate in 30 secondi, divise per materia. Cerca quella che ti incuriosisce.</p>
    </section>
    <div class="explore-tools">
      <label class="search">
        <span aria-hidden="true">🔎</span>
        <input id="search-input" data-testid="search-input" type="search" placeholder="Cerca: dentifricio, luna, caffè…" aria-label="Cerca curiosità" value="${esc(exploreQuery)}" autocomplete="off" />
      </label>
      <div class="chips" id="subject-chips" role="group" aria-label="Filtra per materia">
        ${subjects
          .map(
            (s) =>
              `<button type="button" class="chip${exploreSubject === s ? ' is-active' : ''}" data-subject-chip="${esc(s)}" aria-pressed="${
                exploreSubject === s
              }">${s === 'Tutte' ? '✨ Tutte' : `${subjectInfo(s).icon} ${esc(s)}`}</button>`
          )
          .join('')}
      </div>
    </div>
    <p class="result-count" id="result-count" data-testid="result-count" aria-live="polite"></p>
    <div class="grid" id="grid" data-testid="explore-grid"></div>
  `;
  renderExploreGrid();
  document.getElementById('search-input').addEventListener('input', (event) => {
    exploreQuery = event.target.value;
    renderExploreGrid();
  });
  document.getElementById('subject-chips').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-subject-chip]');
    if (!btn) return;
    exploreSubject = btn.dataset.subjectChip;
    document.querySelectorAll('[data-subject-chip]').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    renderExploreGrid();
  });
  bindCardFavorites(document.getElementById('grid'));
}

function viewFavorites() {
  const data = store.getData();
  const items = data.favorites.map((id) => getItem(id)).filter(Boolean);
  const view = document.getElementById('view');
  view.innerHTML = `
    <section class="page-head">
      <span class="eyebrow">⭐ Preferiti</span>
      <h1>Le tue curiosità salvate</h1>
      <p>${items.length ? 'Ritrova qui i video che vuoi rivedere o mostrare in classe.' : 'Salva le curiosità che ti piacciono con la stella: le ritroverai qui.'}</p>
    </section>
    ${
      items.length
        ? `<div class="grid" id="fav-grid" data-testid="favorites-grid">${items.map((item) => cardHtml(item, data.favorites)).join('')}</div>`
        : `<div class="empty">
            <div class="empty-emoji" aria-hidden="true">⭐</div>
            <h2>Ancora nessun preferito</h2>
            <p>Apri una curiosità e tocca “Aggiungi ai preferiti”. La stella funziona anche sulle card dell’archivio.</p>
            <a class="btn primary" href="#/esplora">Esplora l’archivio</a>
          </div>`
    }
  `;
  const grid = document.getElementById('fav-grid');
  if (grid) bindCardFavorites(grid, { rerenderOnRemove: true });
}

function viewProfile() {
  const view = document.getElementById('view');
  const user = store.getCurrentUser();

  if (!user) {
    view.innerHTML = `
      <section class="page-head">
        <span class="eyebrow">👤 Profilo</span>
        <h1>Il tuo angolo di curiosità</h1>
        <p>Crea un account per ritrovare preferiti, punti e serie dei giorni. Puoi anche usare l’app senza account.</p>
      </section>
      <div class="auth-wrap">
        <div class="auth-card">
          <div class="auth-switch" role="tablist" aria-label="Accedi o crea account">
            <button type="button" class="auth-tab is-active" role="tab" aria-selected="true" data-mode="login">Accedi</button>
            <button type="button" class="auth-tab" role="tab" aria-selected="false" data-mode="register">Crea account</button>
          </div>
          <form id="auth-form" novalidate>
            <label class="field" id="name-field" hidden>
              <span>Nome o nickname</span>
              <input name="name" type="text" autocomplete="name" maxlength="40" placeholder="Matthias" />
            </label>
            <label class="field">
              <span>Nome utente</span>
              <input name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" placeholder="matthias" required />
            </label>
            <label class="field">
              <span>Password</span>
              <input name="password" type="password" autocomplete="current-password" placeholder="Almeno 8 caratteri" required />
            </label>
            <p class="form-hint" id="password-hint">Almeno 8 caratteri. La password non viene mai salvata in chiaro.</p>
            <p class="form-error" id="form-error" role="alert" hidden></p>
            <button type="submit" class="btn primary wide" id="auth-submit" data-testid="auth-submit">Accedi</button>
          </form>
          <div class="auth-note">
            <span aria-hidden="true">🔒</span>
            <p><strong>Account locale a questo dispositivo.</strong> La password è salvata solo come hash bcrypt con salt (incluso nell’hash). Nessuna chiave o segreto è inserito nel codice della pagina.</p>
          </div>
        </div>
        <aside class="auth-side">
          <h2>Cosa sblocchi con l’account</h2>
          <ul class="benefit-list">
            <li><span aria-hidden="true">⭐</span><div><strong>Preferiti</strong><small>Salva le curiosità da rivedere o portare in classe.</small></div></li>
            <li><span aria-hidden="true">🧠</span><div><strong>Quiz e punti</strong><small>Ogni quiz corretto vale 10 punti, ogni video 2.</small></div></li>
            <li><span aria-hidden="true">🔥</span><div><strong>Serie di giorni</strong><small>Guarda almeno un video al giorno per far crescere la serie.</small></div></li>
            <li><span aria-hidden="true">📱</span><div><strong>Su questo dispositivo</strong><small>I dati restano nel browser e non vengono inviati a nessun server.</small></div></li>
          </ul>
          <p class="auth-side-note">Puoi continuare come ospite: preferiti e progressi restano comunque salvati su questo dispositivo.</p>
        </aside>
      </div>
    `;

    let mode = 'login';
    const form = document.getElementById('auth-form');
    const nameField = document.getElementById('name-field');
    const usernameInput = form.querySelector('[name="username"]');
    const passwordInput = form.querySelector('[name="password"]');
    const hint = document.getElementById('password-hint');
    const errorEl = document.getElementById('form-error');
    const submitBtn = document.getElementById('auth-submit');
    const authTabs = [...document.querySelectorAll('.auth-tab')];

    function applyMode(nextMode) {
      mode = nextMode;
      errorEl.hidden = true;
      authTabs.forEach((t) => {
        const on = t.dataset.mode === mode;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
      });
      nameField.hidden = mode !== 'register';
      form.reset();
      if (mode === 'register') {
        usernameInput.autocomplete = 'username';
        passwordInput.autocomplete = 'new-password';
        passwordInput.placeholder = 'Scegli una password (min. 8 caratteri)';
        hint.textContent = 'Almeno 8 caratteri. La password viene salvata solo come hash bcrypt con salt.';
        submitBtn.textContent = 'Crea account';
      } else {
        passwordInput.autocomplete = 'current-password';
        passwordInput.placeholder = 'La tua password';
        hint.textContent = 'Inserisci la password del tuo account locale.';
        submitBtn.textContent = 'Accedi';
      }
    }

    authTabs.forEach((tab) => tab.addEventListener('click', () => applyMode(tab.dataset.mode)));

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      errorEl.hidden = true;
      const username = usernameInput.value;
      const password = passwordInput.value;
      const name = form.querySelector('[name="name"]').value;
      submitBtn.disabled = true;
      const oldLabel = submitBtn.textContent;
      submitBtn.textContent = mode === 'register' ? 'Creo l’account…' : 'Controllo…';
      try {
        if (mode === 'register') {
          await store.register({ name, username, password });
          render();
          toast('Account creato! La password è salvata solo come hash.');
        } else {
          await store.login({ username, password });
          render();
          toast('Bentornato!');
        }
      } catch (err) {
        errorEl.textContent = err?.message || 'Qualcosa è andato storto. Riprova.';
        errorEl.hidden = false;
        submitBtn.disabled = false;
        submitBtn.textContent = oldLabel;
      }
    });
    return;
  }

  const data = store.getData();
  const stats = store.getStats(data);
  const recent = Object.entries(data.quizzes)
    .map(([id, result]) => ({ item: getItem(id), ...result }))
    .filter((r) => r.item)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 5);
  const total = CURIOSITIES.length;
  const watchedPct = Math.round((stats.watchedCount / total) * 100);
  const quizPct = Math.round((stats.quizDone / total) * 100);
  const firstDate = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(user.createdAt)
  );

  view.innerHTML = `
    <section class="page-head profile-head">
      <div class="profile-avatar" aria-hidden="true">${esc((user.name || user.username).charAt(0).toUpperCase())}</div>
      <div>
        <span class="eyebrow">👤 Profilo</span>
        <h1>Ciao, ${esc(user.name)}! 👋</h1>
        <p>@${esc(user.username)} · account locale creato il ${esc(firstDate)}</p>
      </div>
    </section>

    <div class="stats-grid">
      <div class="stat"><span class="stat-icon" aria-hidden="true">🏆</span><strong data-testid="stat-points">${stats.points}</strong><span>punti</span></div>
      <div class="stat"><span class="stat-icon" aria-hidden="true">🎬</span><strong data-testid="stat-watched">${stats.watchedCount}</strong><span>video guardati</span></div>
      <div class="stat"><span class="stat-icon" aria-hidden="true">🧠</span><strong data-testid="stat-quiz">${stats.quizCorrect}/${stats.quizDone}</strong><span>quiz corretti</span></div>
      <div class="stat"><span class="stat-icon" aria-hidden="true">🔥</span><strong data-testid="stat-streak">${stats.streak}</strong><span>giorni di fila</span></div>
      <div class="stat"><span class="stat-icon" aria-hidden="true">⭐</span><strong>${stats.favorites}</strong><span>preferiti</span></div>
    </div>

    <div class="profile-grid">
      <section class="panel">
        <h2>I tuoi progressi</h2>
        <div class="progress-row">
          <div class="progress-label"><span>Video completati</span><strong>${stats.watchedCount} / ${total}</strong></div>
          <div class="bar"><span style="width:${watchedPct}%"></span></div>
        </div>
        <div class="progress-row">
          <div class="progress-label"><span>Quiz affrontati</span><strong>${stats.quizDone} / ${total}</strong></div>
          <div class="bar"><span style="width:${quizPct}%"></span></div>
        </div>
        <div class="panel-actions">
          <a class="btn primary" href="#/oggi">Guarda la curiosità di oggi</a>
          <a class="btn ghost" href="#/esplora">Esplora l’archivio</a>
        </div>
      </section>
      <section class="panel">
        <h2>Ultimi quiz</h2>
        ${
          recent.length
            ? `<ul class="recent-list">${recent
                .map(
                  (r) => `
                  <li>
                    <a href="#/curiosita/${encodeURIComponent(r.item.id)}">
                      <span class="recent-emoji" aria-hidden="true">${esc(r.item.emoji)}</span>
                      <span class="recent-text"><strong>${esc(r.item.title)}</strong><small>${esc(r.item.subject)} · ${esc(
                        r.date || ''
                      )}</small></span>
                      <span class="recent-result ${r.correct ? 'ok' : 'no'}">${r.correct ? '✓' : '✕'}</span>
                    </a>
                  </li>`
                )
                .join('')}</ul>`
            : `<div class="panel-empty"><span aria-hidden="true">🧠</span><p>Non hai ancora risposto a nessun quiz. Apri la curiosità di oggi e mettiti alla prova!</p></div>`
        }
      </section>
    </div>

    <div class="profile-actions">
      <button type="button" class="btn ghost" id="logout-btn" data-testid="logout-button">Esci dall’account</button>
      <p class="security-note"><span aria-hidden="true">🔒</span> Account locale: password salvata solo come hash bcrypt con salt. Nessun dato lascia questo dispositivo.</p>
    </div>
  `;

  document.getElementById('logout-btn').addEventListener('click', () => {
    store.logout();
    render();
    toast('Sei uscito dall’account.');
  });
}

function render() {
  if (player) {
    player.destroy();
    player = null;
  }
  const route = parseHash();
  app.innerHTML = `
    ${headerHtml(route)}
    <main id="view" class="container view"></main>
    ${bottomNavHtml(route)}
    ${route.name === 'oggi' || route.name === 'giorno' ? '' : ''}
    <div id="toast" class="toast" role="status" aria-live="polite"></div>
  `;
  if (route.name === 'giorno') viewDay(route);
  else if (route.name === 'esplora') viewExplore();
  else if (route.name === 'preferiti') viewFavorites();
  else if (route.name === 'profilo') viewProfile();
  else if (route.name === 'curiosita') viewDetail(route);
  else viewDay({ name: 'oggi' });
}

function onRouteChange() {
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

if (!location.hash) {
  history.replaceState(null, '', '#/oggi');
}
window.addEventListener('hashchange', onRouteChange);
render();
