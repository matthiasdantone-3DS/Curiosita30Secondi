import { SCENE_BOUNDS, VIDEO_DURATION, sceneIndexAt, subjectInfo } from '../data/curiosities.js';

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function fmt(seconds) {
  const s = Math.max(0, Math.min(VIDEO_DURATION, Math.floor(seconds)));
  return `00:${String(s).padStart(2, '0')}`;
}

// Player del video animato da 30 secondi: 5 scene, barra di avanzamento,
// pausa/riprendi, ricomincia, voce narrante (se il browser la supporta) e schermo intero.
export function createVideoPlayer(container, item, { onWatched } = {}) {
  const info = subjectInfo(item.subject);
  const segments = item.scenes
    .map((_, i) => {
      const dur = SCENE_BOUNDS[i + 1] - SCENE_BOUNDS[i];
      return `<span class="seg" style="flex:${dur}"><span class="seg-fill" data-seg="${i}"></span></span>`;
    })
    .join('');

  container.innerHTML = `
    <div class="player" style="--sc:${info.color}; --sc2:${info.color2}">
      <div class="video-stage" data-testid="video-stage" tabindex="0" role="button" aria-label="Video di 30 secondi: ${esc(item.title)}. Premi per riprodurre o mettere in pausa.">
        <div class="stage-bg" aria-hidden="true">
          <span class="blob blob1"></span>
          <span class="blob blob2"></span>
          <span class="blob blob3"></span>
          <span class="stage-lines"></span>
        </div>
        <div class="stage-top">
          <span class="video-chip"><span class="rec-dot"></span> VIDEO · 30s</span>
          <span class="stage-subject">${esc(item.subject)}</span>
        </div>
        <div class="stage-visual" data-testid="video-visual" aria-hidden="true">
          <span class="visual-emoji">${esc(item.scenes[0].visual)}</span>
        </div>
        <div class="stage-bigplay" data-testid="big-play" aria-hidden="true">▶</div>
        <div class="stage-caption" data-testid="video-subtitle" aria-live="polite">
          <span class="caption-text">${esc(item.scenes[0].text)}</span>
        </div>
        <div class="stage-bottom">
          <div class="progress" aria-hidden="true">${segments}</div>
          <div class="stage-meta">
            <span class="time-label" data-testid="time-label">00:00 / 00:30</span>
            <span class="scene-label" data-testid="scene-label">Scena 1 di ${item.scenes.length}</span>
          </div>
        </div>
      </div>
      <div class="player-controls">
        <button type="button" class="ctrl primary" data-testid="play-button" aria-label="Riproduci video">
          <span class="ctrl-icon" data-role="play-icon">▶</span>
          <span data-role="play-label">Riproduci</span>
        </button>
        <button type="button" class="ctrl" data-testid="restart-button">
          <span class="ctrl-icon">↺</span><span>Da capo</span>
        </button>
        <button type="button" class="ctrl" data-testid="voice-button" aria-pressed="false">
          <span class="ctrl-icon">🔊</span><span data-role="voice-label">Voce: off</span>
        </button>
        <button type="button" class="ctrl" data-testid="fullscreen-button">
          <span class="ctrl-icon">⛶</span><span>Schermo intero</span>
        </button>
      </div>
    </div>
  `;

  const stage = container.querySelector('[data-testid="video-stage"]');
  const visualEl = container.querySelector('[data-testid="video-visual"]');
  const subtitleWrap = container.querySelector('[data-testid="video-subtitle"]');
  const captionText = container.querySelector('.caption-text');
  const bigPlay = container.querySelector('[data-testid="big-play"]');
  const timeLabel = container.querySelector('[data-testid="time-label"]');
  const sceneLabel = container.querySelector('[data-testid="scene-label"]');
  const segFills = [...container.querySelectorAll('[data-seg]')];
  const playBtn = container.querySelector('[data-testid="play-button"]');
  const playIcon = container.querySelector('[data-role="play-icon"]');
  const playLabel = container.querySelector('[data-role="play-label"]');
  const restartBtn = container.querySelector('[data-testid="restart-button"]');
  const voiceBtn = container.querySelector('[data-testid="voice-button"]');
  const voiceLabel = container.querySelector('[data-role="voice-label"]');
  const fullscreenBtn = container.querySelector('[data-testid="fullscreen-button"]');

  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  const SpeechUtterance = typeof window !== 'undefined' ? window.SpeechSynthesisUtterance : null;
  let italianVoice = null;
  let voiceOn = false;
  let elapsed = 0;
  let playing = false;
  let finished = false;
  let sceneIdx = -1;
  let rafId = 0;
  let lastTs = 0;
  let completed = false;
  let destroyed = false;

  function pickVoice() {
    if (!synth) return;
    try {
      const voices = synth.getVoices();
      italianVoice = voices.find((v) => /^it([-_]|$)/i.test(v.lang)) || null;
    } catch {
      italianVoice = null;
    }
  }

  function stopSpeech() {
    if (!synth) return;
    try {
      synth.cancel();
    } catch {
      /* ignora */
    }
  }

  function speakScene(index) {
    if (!synth || !SpeechUtterance || !voiceOn || !playing || destroyed) return;
    const text = item.scenes[index]?.text;
    if (!text) return;
    try {
      synth.cancel();
      const utterance = new SpeechUtterance(text);
      utterance.lang = 'it-IT';
      utterance.rate = 1.05;
      if (italianVoice) utterance.voice = italianVoice;
      synth.speak(utterance);
    } catch {
      /* la voce è un extra: il video funziona anche senza */
    }
  }

  function setScene(index) {
    if (index === sceneIdx) return;
    sceneIdx = index;
    const scene = item.scenes[index];
    visualEl.innerHTML = `<span class="visual-emoji">${esc(scene.visual)}</span>`;
    visualEl.classList.remove('pop');
    // fa ripartire l'animazione
    void visualEl.offsetWidth;
    visualEl.classList.add('pop');
    captionText.textContent = scene.text;
    subtitleWrap.classList.remove('caption-in');
    void subtitleWrap.offsetWidth;
    subtitleWrap.classList.add('caption-in');
    sceneLabel.textContent = `Scena ${index + 1} di ${item.scenes.length}`;
    speakScene(index);
  }

  function render() {
    const currentScene = finished ? item.scenes.length - 1 : sceneIndexAt(elapsed);
    if (currentScene !== sceneIdx) setScene(currentScene);

    timeLabel.textContent = `${fmt(elapsed)} / 00:30`;
    segFills.forEach((fill, i) => {
      const start = SCENE_BOUNDS[i];
      const end = SCENE_BOUNDS[i + 1];
      const frac = Math.max(0, Math.min(1, (elapsed - start) / (end - start)));
      fill.style.transform = `scaleX(${frac})`;
    });

    stage.classList.toggle('is-playing', playing);
    stage.classList.toggle('is-finished', finished);
    stage.classList.toggle('is-paused', !playing);

    bigPlay.textContent = finished ? '↻' : '▶';
    if (playing) {
      playIcon.textContent = '⏸';
      playLabel.textContent = 'Pausa';
      playBtn.setAttribute('aria-label', 'Metti in pausa il video');
    } else if (finished) {
      playIcon.textContent = '↻';
      playLabel.textContent = 'Rivedi';
      playBtn.setAttribute('aria-label', 'Rivedi il video dall’inizio');
    } else {
      playIcon.textContent = '▶';
      playLabel.textContent = elapsed > 0 ? 'Continua' : 'Riproduci';
      playBtn.setAttribute('aria-label', 'Riproduci il video');
    }
  }

  function tick(ts) {
    if (!playing || destroyed) return;
    if (!lastTs) lastTs = ts;
    const delta = Math.min(0.25, (ts - lastTs) / 1000);
    lastTs = ts;
    elapsed = Math.min(VIDEO_DURATION, elapsed + delta);
    render();
    if (elapsed >= VIDEO_DURATION) {
      finish();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function finish() {
    playing = false;
    finished = true;
    elapsed = VIDEO_DURATION;
    cancelAnimationFrame(rafId);
    stopSpeech();
    render();
    if (!completed) {
      completed = true;
      try {
        onWatched?.();
      } catch {
        /* non bloccare il player */
      }
    }
  }

  function play() {
    if (playing || destroyed) return;
    if (finished || elapsed >= VIDEO_DURATION) {
      elapsed = 0;
      finished = false;
      sceneIdx = -1;
    }
    playing = true;
    lastTs = 0;
    render();
    if (voiceOn) speakScene(sceneIdx);
    rafId = requestAnimationFrame(tick);
  }

  function pause() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(rafId);
    stopSpeech();
    render();
  }

  function toggle() {
    if (playing) pause();
    else play();
  }

  function restart() {
    cancelAnimationFrame(rafId);
    stopSpeech();
    playing = false;
    finished = false;
    elapsed = 0;
    sceneIdx = -1;
    render();
    play();
  }

  function toggleVoice() {
    if (!synth) return;
    voiceOn = !voiceOn;
    voiceBtn.setAttribute('aria-pressed', String(voiceOn));
    voiceBtn.classList.toggle('is-on', voiceOn);
    voiceLabel.textContent = voiceOn ? 'Voce: on' : 'Voce: off';
    if (voiceOn && playing) speakScene(sceneIdx);
    if (!voiceOn) stopSpeech();
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (stage.requestFullscreen) {
        await stage.requestFullscreen();
      }
    } catch {
      /* schermo intero non disponibile */
    }
  }

  function onKeydown(event) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      toggle();
    }
  }

  stage.addEventListener('click', toggle);
  stage.addEventListener('keydown', onKeydown);
  playBtn.addEventListener('click', toggle);
  restartBtn.addEventListener('click', restart);
  voiceBtn.addEventListener('click', toggleVoice);
  fullscreenBtn.addEventListener('click', toggleFullscreen);

  if (!synth) {
    voiceBtn.disabled = true;
    voiceLabel.textContent = 'Voce non disponibile';
    voiceBtn.title = 'Questo browser non supporta la voce narrante.';
  } else {
    pickVoice();
    synth.addEventListener?.('voiceschanged', pickVoice);
  }

  render();

  return {
    destroy() {
      destroyed = true;
      playing = false;
      cancelAnimationFrame(rafId);
      stopSpeech();
      if (synth) synth.removeEventListener?.('voiceschanged', pickVoice);
      stage.removeEventListener('click', toggle);
      stage.removeEventListener('keydown', onKeydown);
      playBtn.removeEventListener('click', toggle);
      restartBtn.removeEventListener('click', restart);
      voiceBtn.removeEventListener('click', toggleVoice);
      fullscreenBtn.removeEventListener('click', toggleFullscreen);
    },
    play,
    pause,
    toggle,
  };
}
