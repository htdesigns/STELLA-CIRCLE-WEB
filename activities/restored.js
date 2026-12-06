/* STELLA CYCLE ACTIVITIES v0.1.3 — three-scene creative carousels and two distinct original music loops.
   No copyrighted recordings, third-party scripts, network access or auto-audio.
   AudioContext is created only after an explicit user gesture. */
(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, min, max) => Math.min(max, Math.max(min, Number(n) || 0));

  // LISTEN: three original art covers, user controls and visibility awareness.
  const collection = document.querySelector('[data-stella-collection]');
  if (collection) {
    const jackets = Array.from(collection.querySelectorAll('.activities-record-cover'));
    const prev = collection.querySelector('[data-cover-prev]');
    const next = collection.querySelector('[data-cover-next]');
    const toggle = collection.querySelector('[data-cover-toggle]');
    const label = collection.querySelector('[data-cover-toggle-label]');
    const count = collection.querySelector('[data-cover-count]');
    let index = 0;
    let autoplay = !reduce.matches;
    let timer = null;
    const render = () => {
      jackets.forEach((jacket, i) => {
        const d = (i - index + jackets.length) % jackets.length;
        jacket.dataset.coverPosition = d === 0 ? 'front' : d === 1 ? 'right' : 'left';
      });
      if (count) count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(jackets.length).padStart(2, '0')}`;
      if (toggle) toggle.setAttribute('aria-pressed', String(autoplay));
      if (label) label.textContent = autoplay ? '停止' : '再生';
    };
    const stop = () => { if (timer !== null) window.clearInterval(timer); timer = null; };
    const schedule = () => {
      stop();
      if (autoplay && !document.hidden && jackets.length > 1) {
        timer = window.setInterval(() => { index = (index + 1) % jackets.length; render(); }, 3500);
      }
    };
    const step = (delta) => { index = (index + delta + jackets.length) % jackets.length; render(); schedule(); };
    prev?.addEventListener('click', () => { autoplay = false; step(-1); });
    next?.addEventListener('click', () => { autoplay = false; step(1); });
    toggle?.addEventListener('click', () => { autoplay = !autoplay; render(); schedule(); });
    collection.addEventListener('mouseenter', stop);
    collection.addEventListener('mouseleave', schedule);
    collection.addEventListener('focusin', stop);
    collection.addEventListener('focusout', () => {
      window.setTimeout(() => { if (!collection.contains(document.activeElement)) schedule(); }, 0);
    });
    document.addEventListener('visibilitychange', schedule);
    reduce.addEventListener('change', () => { if (reduce.matches) autoplay = false; render(); schedule(); });
    render(); schedule();
  }

  // CREATE and CONNECT: accessible independent slideshows. Neither needs a network request.
  function initSceneSlideshow(name, delayMs) {
    const root = document.querySelector(`[data-${name}-show]`);
    if (!root) return;
    const slides = Array.from(root.querySelectorAll(`[data-${name}-slide]`));
    const prev = root.querySelector(`[data-${name}-prev]`);
    const next = root.querySelector(`[data-${name}-next]`);
    const toggle = root.querySelector(`[data-${name}-toggle]`);
    const toggleLabel = root.querySelector(`[data-${name}-toggle-label]`);
    const count = root.querySelector(`[data-${name}-count]`);
    let index = 0;
    let autoplay = !reduce.matches;
    let timer = null;
    function stop() { if (timer !== null) clearInterval(timer); timer = null; }
    function render() {
      slides.forEach((slide,i) => {
        const active = i === index;
        slide.dataset.active = String(active);
        slide.setAttribute('aria-hidden', String(!active));
        // Non-visible slides must not be reachable through keyboard navigation.
        slide.inert = !active;
      });
      if (count) count.textContent = `${String(index+1).padStart(2,'0')} / ${String(slides.length).padStart(2,'0')}`;
      if (toggle) toggle.setAttribute('aria-pressed', String(autoplay));
      if (toggleLabel) toggleLabel.textContent = autoplay ? '停止' : '再生';
    }
    function schedule() {
      stop();
      if (autoplay && !document.hidden && slides.length > 1) {
        timer = setInterval(() => { index = (index+1)%slides.length; render(); }, delayMs);
      }
    }
    function step(delta) { autoplay = false; index = (index+delta+slides.length)%slides.length; render(); schedule(); }
    prev?.addEventListener('click', () => step(-1));
    next?.addEventListener('click', () => step(1));
    toggle?.addEventListener('click', () => { autoplay = !autoplay; render(); schedule(); });
    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', schedule);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', () => setTimeout(() => { if (!root.contains(document.activeElement)) schedule(); },0));
    document.addEventListener('visibilitychange', schedule);
    reduce.addEventListener('change', () => { if (reduce.matches) autoplay = false; render(); schedule(); });
    render(); schedule();
  }
  initSceneSlideshow('create', 4800);
  initSceneSlideshow('connect', 5400);

  // MIX: equal-power visual/crossfader demonstration with original Web Audio tones.
  const slider = document.querySelector('[data-stella-crossfader]');
  if (!slider) return;
  const left = document.querySelector('[data-meter-a]');
  const right = document.querySelector('[data-meter-b]');
  const leftText = document.querySelector('[data-output-a]');
  const rightText = document.querySelector('[data-output-b]');
  const mixToggle = document.querySelector('[data-mix-autoplay-toggle]');
  const mixLabel = document.querySelector('[data-mix-autoplay-label]');
  const soundToggle = document.querySelector('[data-sound-toggle]');
  const soundState = document.querySelector('[data-sound-state]');
  const deckActive = {a: true, b: true};
  const pitchBend = {a: 0, b: 0};
  const controls = {
    a: {filter: 62, trim: 65, level: 87, tempo: 0, eq_hi:50, eq_mid:50, eq_low:50},
    b: {filter: 62, trim: 65, level: 87, tempo: 0, eq_hi:50, eq_mid:50, eq_low:50}
  };
  let autoplay = !reduce.matches;
  let raf = null;
  let phase = 0;
  let lastTime = null;
  let ctx = null;
  let channels = null;
  let scheduler = null;
  let noteIndex = 0;
  let nextNoteTime = 0;
  let soundOn = false;
  const tempoBase = 128;
  let percussionNoise = null;

  // Deterministic static waveforms; the bars move only while sound plays.
  document.querySelectorAll('[data-wave]').forEach(wave => {
    const side = wave.dataset.wave;
    for (let i = 0; i < 43; i++) {
      const bar = document.createElement('i');
      const v = 16 + Math.abs(Math.sin(i * 1.9 + (side === 'a' ? 0 : 2.1)) * Math.cos(i * .31)) * 74;
      bar.style.setProperty('--h', String(Math.round(v)));
      wave.append(bar);
    }
  });

  function showSoundState(message) {
    if (soundToggle) {
      soundToggle.setAttribute('aria-pressed', String(soundOn));
      soundToggle.textContent = soundOn ? '■ SOUND OFF' : '▶ SOUND ON';
    }
    if (soundState) soundState.textContent = message || (soundOn ? '音声ON · オリジナル・デモ再生中' : '音声OFF · 自動デモ中');
    document.querySelectorAll('[data-wave]').forEach(wave => { wave.dataset.playing = String(soundOn && !reduce.matches); });
  }

  function audioOutputLevels() {
    const b = clamp(slider.value, 0, 100) / 100;
    const a = Math.cos(b * Math.PI / 2);
    const bb = Math.sin(b * Math.PI / 2);
    return {a, b: bb};
  }
  function syncAudioLevels() {
    if (!ctx || !channels) return;
    const now = ctx.currentTime;
    const levels = audioOutputLevels();
    ['a', 'b'].forEach(side => {
      const ch = channels[side];
      const c = controls[side];
      const vol = (deckActive[side] ? 1 : 0) * levels[side] * (c.level / 100) * (c.trim / 100);
      ch.gain.gain.setTargetAtTime(vol, now, .027);
      ch.filter.frequency.setTargetAtTime(180 * Math.pow(38, c.filter / 100), now, .035);
      for(const band of ['hi','mid','low']) ch[band].gain.setTargetAtTime((c['eq_'+band] - 50) * .22, now, .035);
    });
  }
  function updateCrossfader() {
    const b = clamp(slider.value, 0, 100);
    const a = 100 - b;
    if (left) left.style.width = `${a}%`;
    if (right) right.style.width = `${b}%`;
    if (leftText) leftText.textContent = `${a}%`;
    if (rightText) rightText.textContent = `${b}%`;
    slider.setAttribute('aria-valuetext', `デッキA ${a}パーセント、デッキB ${b}パーセント`);
    syncAudioLevels();
  }
  function showAutoState() {
    if (mixToggle) mixToggle.setAttribute('aria-pressed', String(autoplay));
    if (mixLabel) mixLabel.textContent = autoplay ? '❚❚ 一時停止' : '▶ 自動デモ';
  }
  function stopAuto() { if (raf !== null) cancelAnimationFrame(raf); raf = null; lastTime = null; }
  function tick(time) {
    if (!autoplay || document.hidden) { stopAuto(); return; }
    if (lastTime !== null) phase += Math.min(time - lastTime, 200) / 14000 * Math.PI * 2;
    lastTime = time;
    slider.value = String(Math.round(50 + 49 * Math.sin(phase)));
    updateCrossfader();
    raf = requestAnimationFrame(tick);
  }
  function scheduleAuto() {
    stopAuto(); showAutoState();
    if (autoplay && !document.hidden) raf = requestAnimationFrame(tick);
  }
  slider.addEventListener('input', () => { autoplay = false; updateCrossfader(); scheduleAuto(); });
  mixToggle?.addEventListener('click', () => {
    autoplay = !autoplay;
    if (autoplay) phase = Math.asin(clamp((clamp(slider.value, 0, 100) - 50) / 49, -1, 1));
    scheduleAuto();
  });

  // Two fully original miniature tracks, clock-locked at 128 BPM.
  // A = melodic uplifting trance (arp + warm chords); B = hard house (drum groove + syncopated bass + stabs).
  // No prerecorded songs, third-party samples, fetches or copyrighted melodies.
  const progressions = {
    a: [[220,261.63,329.63],[174.61,220,261.63],[261.63,329.63,392],[196,246.94,293.66]],
    b: [[110,130.81,164.81],[98,123.47,146.83],[87.31,110,130.81],[82.41,103.83,123.47]]
  };
  function envelopeTone(side, freq, start, duration, loudness=.17, wave='triangle') {
    if (!ctx || !channels || !freq || !deckActive[side]) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq * Math.pow(2, controls[side].tempo / 240), start);
    osc.detune.setValueAtTime(pitchBend[side], start);
    amp.gain.setValueAtTime(.0001, start);
    amp.gain.exponentialRampToValueAtTime(Math.max(.00011,loudness), start + .012);
    amp.gain.exponentialRampToValueAtTime(.0001, start + Math.max(duration,.05));
    osc.connect(amp); amp.connect(channels[side].low);
    osc.start(start); osc.stop(start + Math.max(duration,.05) + .025);
    osc.addEventListener('ended', () => { osc.disconnect(); amp.disconnect(); }, {once:true});
  }
  function kick(side, start, level=.7) {
    if (!ctx || !deckActive[side]) return;
    const osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(side==='a'?128:174,start);
    osc.frequency.exponentialRampToValueAtTime(side==='a'?48:55,start+.14);
    amp.gain.setValueAtTime(level,start);
    amp.gain.exponentialRampToValueAtTime(.0001,start+.23);
    osc.connect(amp); amp.connect(channels[side].low);
    osc.start(start); osc.stop(start+.25);
    osc.addEventListener('ended',()=>{osc.disconnect();amp.disconnect();},{once:true});
  }
  function percussion(side,start,duration,level,highpass=1400) {
    if (!ctx || !percussionNoise || !deckActive[side]) return;
    const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), amp = ctx.createGain();
    src.buffer = percussionNoise;
    hp.type='highpass'; hp.frequency.value=highpass;
    amp.gain.setValueAtTime(Math.max(.0001,level),start);
    amp.gain.exponentialRampToValueAtTime(.0001,start+duration);
    src.connect(hp); hp.connect(amp); amp.connect(channels[side].low);
    src.start(start); src.stop(start+duration+.008);
    src.addEventListener('ended',()=>{src.disconnect();hp.disconnect();amp.disconnect();},{once:true});
  }
  function chord(side,notes,start,seconds,volume,wave) {
    for(const note of notes) envelopeTone(side,note,start,seconds,volume/notes.length,wave);
  }
  function beatStep(start, step) {
    if (!soundOn || !ctx || !channels) return;
    const within = step%16, bar = Math.floor(step/16)%4;
    const harmony = progressions.a[bar], bass = progressions.b[bar];
    if (deckActive.a) {
      if(within%4===0) kick('a',start,.53);
      if(within%4===2) percussion('a',start,.07,.095,5800);
      if(within%8===4) percussion('a',start,.085,.065,2100);
      // Ascending/syncopated melody is intentionally prominent, even at midpoint crossfade.
      const arp=[0,-1,2,1,0,2,1,-1,1,2,0,1,2,1,0,2][within];
      if(arp>=0 && within%2===0) envelopeTone('a',harmony[arp]*2,start,.17,.18,'triangle');
      if(within===0 || within===8) chord('a',harmony.map(n=>n*2),start,1.13,.18,'sine');
      if(within%4===0) envelopeTone('a',harmony[0]/2,start,.19,.11,'sine');
    }
    if (deckActive.b) {
      if(within%4===0) kick('b',start,.67);
      if(within%8===4) {percussion('b',start,.135,.18,830);envelopeTone('b',180,start,.105,.035,'triangle');}
      if(within%2===0) percussion('b',start,.04,within%4===2?.10:.055,6900);
      // Hard-house bass syncopation: prominent offbeat pumping rather than a second melody.
      if([0,3,6,8,11,14].includes(within)) envelopeTone('b',bass[0],start,.16,.29,'sawtooth');
      if([2,6,10,14].includes(within)) chord('b',[bass[0]*2,bass[1]*2,bass[2]*2],start,.105,.22,'square');
      if(within===15) percussion('b',start,.08,.12,2500);
    }
  }
  function scheduleMusic() {
    if (!ctx || !soundOn) return;
    const beat = 60 / (tempoBase * 4);
    let count = 0;
    while (nextNoteTime < ctx.currentTime + .14 && count++ < 10) {
      beatStep(nextNoteTime, noteIndex++);
      nextNoteTime += beat;
    }
  }
  function initializeAudio() {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) throw new Error('Web Audio unsupported');
    ctx = new AudioContextCtor();
    const master = ctx.createGain(); master.gain.value = .19;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -19; limiter.knee.value = 16; limiter.ratio.value = 12;
    master.connect(limiter); limiter.connect(ctx.destination);
    // Reusable deterministic noise buffer for synthetic hats/claps; not external audio.
    percussionNoise = ctx.createBuffer(1, Math.round(ctx.sampleRate*.3), ctx.sampleRate);
    const samples = percussionNoise.getChannelData(0);
    let seed = 13579;
    for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0; samples[i]=((seed/4294967295)*2-1)*.7;}
    channels = {};
    for (const side of ['a', 'b']) {
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = .8;
      const low = ctx.createBiquadFilter(); low.type='lowshelf'; low.frequency.value=220;
      const mid = ctx.createBiquadFilter(); mid.type='peaking'; mid.frequency.value=1100; mid.Q.value=1;
      const hi = ctx.createBiquadFilter(); hi.type='highshelf'; hi.frequency.value=2800;
      const gain = ctx.createGain(); gain.gain.value = 0;
      low.connect(mid); mid.connect(hi); hi.connect(filter); filter.connect(gain); gain.connect(master);
      channels[side] = {low,mid,hi,filter,gain};
    }
    syncAudioLevels();
  }
  async function setAudioEnabled(enabled) {
    try {
      if (enabled) {
        if (!ctx) initializeAudio();
        await ctx.resume();
        soundOn = true;
        nextNoteTime = ctx.currentTime + .03;
        noteIndex = 0;
        syncAudioLevels();
        if (scheduler === null) scheduler = setInterval(scheduleMusic, 35);
      } else {
        soundOn = false;
        if (scheduler !== null) clearInterval(scheduler);
        scheduler = null;
        if (ctx) await ctx.suspend();
      }
      showSoundState();
    } catch (e) {
      soundOn = false;
      if (scheduler !== null) clearInterval(scheduler);
      scheduler = null;
      showSoundState('音声を再生できません。ブラウザの音声設定をご確認ください。');
      console.warn('STELLA demo audio:', e);
    }
  }
  soundToggle?.addEventListener('click', () => { void setAudioEnabled(!soundOn); });
  document.querySelectorAll('[data-play]').forEach(button => {
    const side = button.dataset.play;
    button.addEventListener('click', () => {
      deckActive[side] = !deckActive[side];
      button.setAttribute('aria-pressed', String(deckActive[side]));
      button.textContent = deckActive[side] ? '▶' : '❚❚';
      syncAudioLevels();
    });
  });
  document.querySelectorAll('[data-cue]').forEach(button => {
    button.addEventListener('click', () => {
      if (ctx && soundOn) { noteIndex = 0; envelopeTone(button.dataset.cue, 440, ctx.currentTime+.005, .11, .20, 'sine'); }
    });
  });
  document.querySelectorAll('[data-pad]').forEach(button => {
    const [side, idx] = button.dataset.pad.split(':');
    button.addEventListener('click', () => {
      button.dataset.hit = 'true';
      window.setTimeout(() => { button.dataset.hit = 'false'; }, 135);
      if (ctx && soundOn) envelopeTone(side, 240 * Math.pow(2,(Number(idx)%8)/12), ctx.currentTime+.005, .15, .30, 'square');
    });
  });
  document.querySelectorAll('[data-filter],[data-trim],[data-channel-level],[data-tempo],[data-eq]').forEach(input => {
    const side = (input.dataset.filter || input.dataset.trim || input.dataset.channelLevel || input.dataset.tempo || input.dataset.eq?.split(':')[0]);
    const kind = input.hasAttribute('data-filter') ? 'filter' : input.hasAttribute('data-trim') ? 'trim' : input.hasAttribute('data-channel-level') ? 'level' : input.hasAttribute('data-tempo') ? 'tempo' : 'eq';
    input.addEventListener('input', () => {
      if (kind === 'eq') controls[side]['eq_'+input.dataset.eq.split(':')[1]] = Number(input.value);
      else controls[side][kind] = Number(input.value);
      syncAudioLevels();
    });
  });
  document.querySelectorAll('[data-jog]').forEach(button => {
    const side = button.dataset.jog;
    let origin = null;
    button.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      origin = e.clientX;
      button.dataset.scratching = 'true';
      button.setPointerCapture(e.pointerId);
    });
    button.addEventListener('pointermove', e => {
      if (origin === null) return;
      pitchBend[side] = clamp((e.clientX - origin) * 12, -1200, 1200);
      button.style.setProperty('--jog-turn', `${Math.round(pitchBend[side]/6)}deg`);
    });
    const release = () => { origin = null; pitchBend[side] = 0; button.dataset.scratching = 'false'; };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      pitchBend[side] = e.key === 'ArrowRight' ? 250 : -250;
      e.preventDefault();
    });
    button.addEventListener('keyup', () => { pitchBend[side] = 0; });
  });

  document.addEventListener('visibilitychange', () => {
    scheduleAuto();
    if (document.hidden && soundOn) void setAudioEnabled(false);
  });
  reduce.addEventListener('change', () => { if (reduce.matches) autoplay = false; scheduleAuto(); showSoundState(); });
  window.addEventListener('pagehide', () => { if (soundOn) void setAudioEnabled(false); });
  updateCrossfader(); showAutoState(); showSoundState(); scheduleAuto();
})();
