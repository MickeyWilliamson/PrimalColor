/**
 * Primal Color 2.0 — Harmonic Spatial Procedural Web Audio Synthesizer
 *
 * Zero external audio assets:
 * - Master DynamicsCompressor + warm filtered algorithmic delay shimmer bus
 * - Spatial stereo panning mapped from world X coordinates
 * - D-Major Pentatonic scale lock so chaotic 3-way battles stay lush & musical
 * - Subtle 104 BPM reactive ambient pulse bed that ducks on pause & silences on tab hide
 */

// D-Major Pentatonic (D4..B5)
const PENTATONIC = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0, // A5
  987.77, // B5
];

// Gentle ambient bass progression (D2, A1, B1, G1)
const AMBIENT_BASS = [73.42, 55.0, 61.74, 49.0];
const AMBIENT_STEP_MS = 288; // ~104 BPM 8th-note grid
const MAX_ACTIVE_VOICES = 24;

export class SynthAudio {
  constructor(options = {}) {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
    this.compressor = null;
    this.delaySend = null;
    this.noiseBuffer = null;

    this.volume = 0.55;
    this.sfxVolume = 0.55;
    this.ambientVolume = 0.45;
    this.muted = false;
    this.musicEnabled = true;
    this.ambientActive = false;
    this.menuAmbientActive = false;
    this.ambientIntensity = 0; // 0..1 combat heat
    this.tabHidden = false;

    this._ambientTimer = null;
    this._ambientStep = 0;

    // Hybrid drop-in handmade audio assets (assets/audio/manifest.json)
    this.manifestUrl = options.manifestUrl || './assets/audio/manifest.json';
    this.audioBaseUrl = options.audioBaseUrl || './assets/audio/';
    this._manifestEntries = null;
    this._manifestLoading = null;
    this._customBuffers = new Map(); // slotName -> AudioBuffer[]
    this._customLastIdx = new Map(); // slotName -> last variation index
    this._decodingSlots = new Set();
    this._battleLoopNode = null;
    this._battleLoopFilter = null;
    this._battleLoopGain = null;
    this._menuLoopNode = null;
    this._menuLoopGain = null;
    this._activeVoices = 0;

    // Rate limiters to prevent voice flooding during huge battles
    this.lastLaunchAt = 0;
    this.lastClashAt = 0;
    this.lastShieldAt = 0;
    this.lastBeamAt = 0;
    this.lastMortarLaunchAt = 0;
    this.lastMortarHitAt = 0;
    this.playerCaptureCombo = 0;
    this.lastPlayerCaptureAt = 0;
  }

  /**
   * Loads assets/audio/manifest.json once (zero extra fetches for null slots).
   * Any non-null slot automatically decodes once Web Audio is unlocked and
   * overrides the matching procedural synth sound; null slots fall back to synth.
   */
  async loadCustomManifest(manifestUrl = this.manifestUrl) {
    if (this._manifestEntries) return this._manifestEntries;
    if (this._manifestLoading) return this._manifestLoading;
    if (typeof fetch !== 'function') return {};

    this._manifestLoading = (async () => {
      try {
        const res = await fetch(manifestUrl, { cache: 'no-cache' });
        if (!res.ok) {
          this._manifestEntries = {};
          return this._manifestEntries;
        }
        const raw = await res.json();
        const entries = {};
        if (raw && typeof raw === 'object') {
          for (const [slot, val] of Object.entries(raw)) {
            if (slot.startsWith('_') || !val) continue;
            const list = Array.isArray(val) ? val : [val];
            const clean = list
              .filter((item) => typeof item === 'string' && item.trim().length > 0)
              .map((item) => item.trim());
            if (clean.length > 0) {
              entries[slot] = clean;
            }
          }
        }
        this._manifestEntries = entries;
        if (this.ctx) {
          this._decodePendingCustomAudio();
        }
        return entries;
      } catch {
        this._manifestEntries = {};
        return this._manifestEntries;
      } finally {
        this._manifestLoading = null;
      }
    })();

    return this._manifestLoading;
  }

  _resolveAudioUrl(file) {
    if (/^(https?:)?\/\//.test(file) || file.startsWith('./') || file.startsWith('/')) {
      return file;
    }
    return `${this.audioBaseUrl}${file}`;
  }

  _decodePendingCustomAudio() {
    if (!this.ctx || !this._manifestEntries || typeof fetch !== 'function') return;
    for (const [slot, files] of Object.entries(this._manifestEntries)) {
      if (this._customBuffers.has(slot) || this._decodingSlots.has(slot)) continue;
      this._decodingSlots.add(slot);
      Promise.all(
        files.map(async (file) => {
          try {
            const res = await fetch(this._resolveAudioUrl(file));
            if (!res.ok) return null;
            const arrayBuf = await res.arrayBuffer();
            if (!this.ctx) return null;
            return await this.ctx.decodeAudioData(arrayBuf.slice(0));
          } catch {
            return null;
          }
        })
      )
        .then((decoded) => {
          const valid = decoded.filter(Boolean);
          if (valid.length > 0) {
            this._customBuffers.set(slot, valid);
            if (slot === 'ambient-battle' || slot === 'ambient-menu') {
              this._syncAmbientLoop();
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          this._decodingSlots.delete(slot);
        });
    }
  }

  hasCustomSound(slot) {
    const list = this._customBuffers.get(slot);
    return Boolean(list && list.length > 0);
  }

  _pickCustomBuffer(slots) {
    const list = Array.isArray(slots) ? slots : [slots];
    for (let i = 0; i < list.length; i++) {
      const slot = list[i];
      const buffers = this._customBuffers.get(slot);
      if (buffers && buffers.length > 0) {
        let idx = 0;
        if (buffers.length > 1) {
          const prev = this._customLastIdx.get(slot);
          idx = Math.floor(Math.random() * buffers.length);
          if (idx === prev) {
            idx = (idx + 1) % buffers.length;
          }
          this._customLastIdx.set(slot, idx);
        }
        return { slot, buffer: buffers[idx] };
      }
    }
    return null;
  }

  _playCustom(
    slots,
    { gain = 0.72, pan = 0, playbackRate = 1, jitter = 0, sendWet = 0.08, bus = 'sfx' } = {}
  ) {
    if (bus === 'sfx' && this.sfxVolume <= 0.001) return false;
    if (bus === 'ambient' && this.ambientVolume <= 0.001) return false;
    if (this._activeVoices >= MAX_ACTIVE_VOICES) return false;
    const picked = this._pickCustomBuffer(slots);
    if (!picked) return false;

    const ctx = this._ensureGraph(false);
    if (!ctx || ctx.state !== 'running') return false;

    try {
      const src = ctx.createBufferSource();
      src.buffer = picked.buffer;
      const rateJitter = jitter > 0 ? 1 + (Math.random() * 2 - 1) * jitter : 1;
      const safeRate = Number.isFinite(playbackRate) ? playbackRate : 1;
      src.playbackRate.value = Math.max(0.5, Math.min(2.0, safeRate * rateJitter));

      const env = ctx.createGain();
      env.gain.value = Math.max(0.0001, Number.isFinite(gain) ? gain : 0.5);

      src.connect(env);
      const extraNodes = this._connectOutput(env, pan, sendWet, bus);
      this._activeVoices++;
      let cleaned = false;
      src.onended = () => {
        if (cleaned) return;
        cleaned = true;
        this._cleanupVoiceNodes([src, env, ...extraNodes]);
      };
      src.start(ctx.currentTime);
      return true;
    } catch (_) {
      return false;
    }
  }

  unlock() {
    this._ensureGraph(true);
    if (!this._manifestEntries && !this._manifestLoading) {
      this.loadCustomManifest();
    } else if (this.ctx) {
      this._decodePendingCustomAudio();
    }
  }

  _syncBusGains() {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.02);
      }
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
      }
      if (this.ambientGain) {
        const ambLevel = this.musicEnabled ? this.ambientVolume : 0;
        this.ambientGain.gain.setTargetAtTime(ambLevel, now, 0.03);
      }
    } catch (_) {}
  }

  _ensureGraph(allowCreate = true) {
    if (this.tabHidden || this.muted) return null;
    if (this.sfxVolume <= 0.001 && this.ambientVolume <= 0.001) return null;
    try {
      if (!this.ctx) {
        if (!allowCreate) return null;
        const AudioCtx =
          typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 1;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxVolume;

        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = this.musicEnabled ? this.ambientVolume : 0;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.16;

        // Parallel warm low-passed shimmer delay bus (attached to SFX bus)
        const delay = this.ctx.createDelay(0.6);
        delay.delayTime.value = 0.21;
        const delayFilter = this.ctx.createBiquadFilter();
        delayFilter.type = 'lowpass';
        delayFilter.frequency.value = 1850;
        const feedback = this.ctx.createGain();
        feedback.gain.value = 0.26;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.22;

        this.delaySend = this.ctx.createGain();
        this.delaySend.gain.value = 1.0;

        this.delaySend.connect(delay);
        delay.connect(delayFilter);
        delayFilter.connect(feedback);
        feedback.connect(delay);
        delayFilter.connect(wet);
        wet.connect(this.sfxGain);

        this.sfxGain.connect(this.masterGain);
        this.ambientGain.connect(this.masterGain);
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this._buildNoiseBuffer();
        if (this._manifestEntries) {
          this._decodePendingCustomAudio();
        }
      }

      if (allowCreate && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch (_) {
      return null;
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    try {
      const sr = Number(this.ctx.sampleRate);
      if (!Number.isFinite(sr) || sr <= 0) return;
      const len = Math.max(1, Math.floor(sr * 0.25));
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.06 * white) / 1.06;
        data[i] = last * 2.8;
      }
      this.noiseBuffer = buf;
    } catch (_) {
      this.noiseBuffer = null;
    }
  }

  setVolume(val) {
    this.setSfxVolume(val);
  }

  setSfxVolume(val) {
    const v = Math.max(0, Math.min(1, Number(val) || 0));
    this.volume = v;
    this.sfxVolume = v;
    this._syncBusGains();
  }

  setAmbientVolume(val) {
    this.ambientVolume = Math.max(0, Math.min(1, Number(val) || 0));
    this.musicEnabled = this.ambientVolume > 0.001;
    this._syncBusGains();
    this._syncAmbientLoop();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._syncBusGains();
    this._syncAmbientLoop();
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (this.musicEnabled && this.ambientVolume <= 0.001) {
      this.ambientVolume = 0.45;
    }
    this._syncBusGains();
    this._syncAmbientLoop();
  }

  setAmbientActive(active, intensity = 0) {
    this.ambientActive = Boolean(active);
    if (this.ambientActive) {
      this.menuAmbientActive = false;
    }
    this.ambientIntensity = Math.max(0, Math.min(1, Number(intensity) || 0));
    if (this._battleLoopFilter && this.ctx) {
      const cutoff = 2200 + this.ambientIntensity * 11800;
      this._battleLoopFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.22);
    }
    this._syncAmbientLoop();
  }

  setMenuAmbientActive(active) {
    this.menuAmbientActive = Boolean(active);
    this._syncAmbientLoop();
  }

  handleVisibilityChange(hidden) {
    this.tabHidden = Boolean(hidden);
    if (this.tabHidden) {
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.ctx && !this.muted && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._syncAmbientLoop();
  }

  _stopCustomLoop(kind) {
    const nodeKey = kind === 'menu' ? '_menuLoopNode' : '_battleLoopNode';
    const gainKey = kind === 'menu' ? '_menuLoopGain' : '_battleLoopGain';
    const filterKey = kind === 'menu' ? null : '_battleLoopFilter';
    const node = this[nodeKey];
    const gain = this[gainKey];
    if (node) {
      try {
        if (gain && this.ctx) {
          const now = this.ctx.currentTime;
          gain.gain.cancelScheduledValues(now);
          gain.gain.setTargetAtTime(0.0001, now, 0.08);
          node.stop(now + 0.26);
        } else {
          node.stop();
        }
      } catch {
        // Ignore already-stopped loop nodes
      }
    }
    this[nodeKey] = null;
    this[gainKey] = null;
    if (filterKey) this[filterKey] = null;
  }

  _startCustomLoop(kind, buffer) {
    const ctx = this._ensureGraph(false);
    if (!ctx || !this.ambientGain) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(kind === 'menu' ? 0.65 : 0.85, now + 0.35);

    if (kind === 'battle') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200 + this.ambientIntensity * 11800, now);
      src.connect(filter);
      filter.connect(gain);
      this._battleLoopFilter = filter;
      this._battleLoopNode = src;
      this._battleLoopGain = gain;
    } else {
      src.connect(gain);
      this._menuLoopNode = src;
      this._menuLoopGain = gain;
    }

    gain.connect(this.ambientGain);
    src.start(now);
  }

  _syncAmbientLoop() {
    const canPlayAmbient =
      this.musicEnabled && this.ambientVolume > 0.001 && !this.tabHidden && !this.muted;
    const shouldRunBattle = this.ambientActive && canPlayAmbient;
    const shouldRunMenu =
      this.menuAmbientActive && !this.ambientActive && canPlayAmbient && this.hasCustomSound('ambient-menu');

    // Battle loop: prefer handmade ambient-battle.mp3 if present, otherwise procedural pulse
    if (shouldRunBattle && this.hasCustomSound('ambient-battle')) {
      if (this._ambientTimer) {
        window.clearInterval(this._ambientTimer);
        this._ambientTimer = null;
      }
      if (!this._battleLoopNode) {
        const picked = this._pickCustomBuffer('ambient-battle');
        if (picked) this._startCustomLoop('battle', picked.buffer);
      }
    } else {
      if (this._battleLoopNode) {
        this._stopCustomLoop('battle');
      }
      if (shouldRunBattle && !this._ambientTimer) {
        this._ambientTimer = window.setInterval(() => this._tickAmbient(), AMBIENT_STEP_MS);
      } else if (!shouldRunBattle && this._ambientTimer) {
        window.clearInterval(this._ambientTimer);
        this._ambientTimer = null;
      }
    }

    // Optional handmade Main Menu ambient loop
    if (shouldRunMenu) {
      if (!this._menuLoopNode) {
        const picked = this._pickCustomBuffer('ambient-menu');
        if (picked) this._startCustomLoop('menu', picked.buffer);
      }
    } else if (this._menuLoopNode) {
      this._stopCustomLoop('menu');
    }
  }

  _tickAmbient() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.ambientVolume <= 0.001) return;
    if (!this.ambientActive || !this.musicEnabled || this.tabHidden) return;

    const step = this._ambientStep++;
    const bar = Math.floor(step / 16) % AMBIENT_BASS.length;
    const stepInBar = step % 16;
    const bassFreq = AMBIENT_BASS[bar];
    const cutoff = 280 + this.ambientIntensity * 620;

    // Warm low-passed bass pulse on beats 0, 6, 10, 14
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) {
      const accent = stepInBar === 0 ? 1.0 : 0.65;
      this._voice({
        freq: bassFreq,
        duration: stepInBar === 0 ? 0.55 : 0.28,
        type: 'triangle',
        gain: 0.16 * accent,
        filterFreq: cutoff,
        sendWet: 0,
        bus: 'ambient',
      });
    }

    // Gentle high crystalline pulse on calm offbeats when battle heats up
    if (this.ambientIntensity > 0.22 && (stepInBar === 4 || stepInBar === 12)) {
      const note = PENTATONIC[(bar * 2 + (stepInBar === 12 ? 3 : 0)) % 6];
      this._voice({
        freq: note,
        duration: 0.24,
        type: 'sine',
        gain: 0.055 * this.ambientIntensity,
        pan: stepInBar === 4 ? -0.35 : 0.35,
        filterFreq: 1600,
        sendWet: 0,
        bus: 'ambient',
      });
    }
  }

  _panFromX(x, arenaWidth = 1600) {
    if (!Number.isFinite(x) || !Number.isFinite(arenaWidth) || arenaWidth <= 0) return 0;
    const norm = (x / arenaWidth) * 2 - 1;
    return Math.max(-0.72, Math.min(0.72, norm * 0.72));
  }

  _cleanupVoiceNodes(nodes) {
    if (this._activeVoices > 0) this._activeVoices--;
    for (let i = 0; i < nodes.length; i++) {
      try {
        nodes[i].disconnect();
      } catch (_) {}
    }
  }

  _connectOutput(node, pan = 0, sendWet = 0.25, bus = 'sfx') {
    const destBus = bus === 'ambient' ? this.ambientGain : this.sfxGain;
    const extraNodes = [];
    if (!this.ctx || !destBus) return extraNodes;
    let tail = node;
    const safePan = Number.isFinite(pan) ? pan : 0;
    if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(safePan) > 0.01) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, safePan));
      tail.connect(panner);
      tail = panner;
      extraNodes.push(panner);
    }
    tail.connect(destBus);
    if (bus === 'sfx' && sendWet > 0 && this.delaySend) {
      const wetTap = this.ctx.createGain();
      wetTap.gain.value = sendWet;
      tail.connect(wetTap);
      wetTap.connect(this.delaySend);
      extraNodes.push(wetTap);
    }
    return extraNodes;
  }

  _voice({
    freq,
    freqEnd = null,
    duration = 0.15,
    type = 'triangle',
    gain = 0.18,
    delay = 0,
    attack = 0.008,
    pan = 0,
    filterFreq = 3600,
    sendWet = 0.25,
    bus = 'sfx',
  }) {
    if (bus === 'sfx' && this.sfxVolume <= 0.001) return;
    if (bus === 'ambient' && this.ambientVolume <= 0.001) return;
    if (this._activeVoices >= MAX_ACTIVE_VOICES) return;
    const ctx = this._ensureGraph(false);
    if (!ctx || ctx.state !== 'running') return;

    try {
      const safeDelay = Number.isFinite(delay) ? Math.max(0, delay) : 0;
      const safeDuration = Number.isFinite(duration) ? Math.max(0.02, duration) : 0.15;
      const safeAttack = Math.min(
        safeDuration * 0.8,
        Number.isFinite(attack) ? Math.max(0.001, attack) : 0.008
      );
      const safeFreq = Number.isFinite(freq) ? Math.max(30, freq) : 440;
      const safeFilterFreq = Number.isFinite(filterFreq) ? Math.max(40, filterFreq) : 3600;
      const now = ctx.currentTime + safeDelay;

      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(safeFreq, now);
      if (freqEnd !== null && Number.isFinite(freqEnd)) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + safeDuration);
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(safeFilterFreq, now);
      filter.Q.value = 1.1;

      const peak = Math.max(0.0001, Number.isFinite(gain) ? gain : 0.12);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + safeAttack);
      env.gain.exponentialRampToValueAtTime(0.0001, now + safeDuration);

      osc.connect(filter);
      filter.connect(env);
      const extraNodes = this._connectOutput(env, pan, sendWet, bus);

      this._activeVoices++;
      let cleaned = false;
      osc.onended = () => {
        if (cleaned) return;
        cleaned = true;
        this._cleanupVoiceNodes([osc, filter, env, ...extraNodes]);
      };

      osc.start(now);
      osc.stop(now + safeDuration + 0.03);
    } catch (_) {}
  }

  _noiseBurst({ duration = 0.09, freqStart = 900, freqEnd = 2200, gain = 0.12, pan = 0 }) {
    if (this.sfxVolume <= 0.001) return;
    if (this._activeVoices >= MAX_ACTIVE_VOICES) return;
    const ctx = this._ensureGraph(false);
    if (!ctx || ctx.state !== 'running' || !this.noiseBuffer) return;

    try {
      const safeDuration = Number.isFinite(duration) ? Math.max(0.02, duration) : 0.09;
      const safeStart = Number.isFinite(freqStart) ? Math.max(40, freqStart) : 900;
      const safeEnd = Number.isFinite(freqEnd) ? Math.max(40, freqEnd) : 2200;
      const safeGain = Math.max(0.0001, Number.isFinite(gain) ? gain : 0.12);
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(safeStart, now);
      bp.frequency.exponentialRampToValueAtTime(safeEnd, now + safeDuration);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(safeGain, now + Math.min(0.01, safeDuration * 0.5));
      env.gain.exponentialRampToValueAtTime(0.0001, now + safeDuration);

      src.connect(bp);
      bp.connect(env);
      const extraNodes = this._connectOutput(env, pan, 0.15);

      this._activeVoices++;
      let cleaned = false;
      src.onended = () => {
        if (cleaned) return;
        cleaned = true;
        this._cleanupVoiceNodes([src, bp, env, ...extraNodes]);
      };

      src.start(now);
      src.stop(now + safeDuration + 0.02);
    } catch (_) {}
  }

  playUiClick() {
    if (this._playCustom('ui-click', { gain: 0.65, jitter: 0.02, sendWet: 0.04 })) return;
    this._voice({
      freq: 587.33,
      freqEnd: 739.99,
      duration: 0.065,
      type: 'sine',
      gain: 0.12,
      filterFreq: 2800,
      sendWet: 0.2,
    });
  }

  playOrbSelect(faction) {
    const specificSlot = `orb-${faction}`;
    const hasSpecific = this.hasCustomSound(specificSlot);
    const ratioMap = { red: 0.88, yellow: 1.0, blue: 1.15 };
    if (
      this._playCustom([specificSlot, 'orb-select'], {
        gain: 0.72,
        playbackRate: hasSpecific ? 1 : ratioMap[faction] || 1,
        sendWet: 0.12,
      })
    ) {
      return;
    }
    const noteMap = { red: 293.66, yellow: 369.99, blue: 440.0 };
    const f = noteMap[faction] || 369.99;
    this._voice({ freq: f, duration: 0.24, type: 'triangle', gain: 0.18, sendWet: 0.55 });
    this._voice({ freq: f * 2, duration: 0.18, type: 'sine', gain: 0.07, delay: 0.02, sendWet: 0.65 });
  }

  playSelectTick(chainCount = 1, x = null, arenaWidth = 1600) {
    const pan = this._panFromX(x, arenaWidth);
    const step = Math.max(0, Math.min(7, chainCount - 1));
    if (
      this._playCustom('select-tick', {
        gain: 0.68,
        pan,
        playbackRate: Math.pow(2, (step * 2) / 12),
        sendWet: 0.08,
      })
    ) {
      return;
    }
    const idx = Math.max(0, Math.min(PENTATONIC.length - 1, chainCount - 1));
    const freq = PENTATONIC[idx];
    this._voice({
      freq,
      duration: 0.11,
      type: 'triangle',
      gain: 0.16,
      pan,
      filterFreq: 2400,
      sendWet: 0.4,
    });
    this._voice({
      freq: freq * 2,
      duration: 0.07,
      type: 'sine',
      gain: 0.055,
      pan,
      sendWet: 0.45,
    });
  }

  playCancel() {
    if (this._playCustom('cancel', { gain: 0.65, sendWet: 0.04 })) return;
    this._voice({
      freq: 329.63,
      freqEnd: 220.0,
      duration: 0.09,
      type: 'sine',
      gain: 0.11,
      filterFreq: 1400,
      sendWet: 0.1,
    });
  }

  playLaunch(chainLength = 1, sendFraction = 0.5, x = null, arenaWidth = 1600) {
    const nowMs = performance.now();
    if (nowMs - this.lastLaunchAt < 50) return;
    this.lastLaunchAt = nowMs;

    const pan = this._panFromX(x, arenaWidth);
    const ratioBoost = sendFraction >= 0.95 ? 2 : sendFraction >= 0.7 ? 1 : 0;
    if (
      this._playCustom('launch', {
        gain: 0.72,
        pan,
        playbackRate: 0.96 + ratioBoost * 0.06 + Math.min(3, Math.max(0, chainLength - 1)) * 0.03,
        jitter: 0.03,
        sendWet: 0.08,
      })
    ) {
      return;
    }
    const baseIdx = Math.min(PENTATONIC.length - 3, Math.max(0, chainLength - 1 + ratioBoost));
    const base = PENTATONIC[baseIdx];

    this._noiseBurst({
      duration: 0.085,
      freqStart: 620,
      freqEnd: 1950 + ratioBoost * 350,
      gain: 0.11,
      pan,
    });
    this._voice({
      freq: base * 0.5,
      freqEnd: base,
      duration: 0.16,
      type: 'triangle',
      gain: 0.2,
      pan,
      filterFreq: 2800,
      sendWet: 0.35,
    });
    if (chainLength > 1 || ratioBoost > 0) {
      this._voice({
        freq: PENTATONIC[baseIdx + 2],
        duration: 0.18,
        type: 'sine',
        gain: 0.09,
        delay: 0.03,
        pan,
        sendWet: 0.5,
      });
    }
  }

  playClash(shielded = false, x = null, arenaWidth = 1600) {
    const nowMs = performance.now();
    if (nowMs - this.lastClashAt < 48) return;
    this.lastClashAt = nowMs;

    const pan = this._panFromX(x, arenaWidth);
    if (shielded) {
      this.playShield(x, arenaWidth);
      return;
    }
    if (this._playCustom('clash', { gain: 0.42, pan, jitter: 0.07, sendWet: 0.05 })) return;
    const note = PENTATONIC[Math.floor(Math.random() * 6)];
    this._voice({
      freq: note * (0.98 + Math.random() * 0.04),
      freqEnd: note * 0.72,
      duration: 0.055,
      type: 'sine',
      gain: 0.065,
      pan,
      filterFreq: 2000,
      sendWet: 0.18,
    });
  }

  playShield(x = null, arenaWidth = 1600) {
    const nowMs = performance.now();
    if (nowMs - this.lastShieldAt < 90) return;
    this.lastShieldAt = nowMs;

    const pan = this._panFromX(x, arenaWidth);
    if (this._playCustom('shield', { gain: 0.62, pan, jitter: 0.04, sendWet: 0.1 })) return;
    this._voice({ freq: 880, duration: 0.12, type: 'sine', gain: 0.11, pan, sendWet: 0.45 });
    this._voice({
      freq: 1318.5,
      duration: 0.14,
      type: 'triangle',
      gain: 0.065,
      delay: 0.015,
      pan,
      sendWet: 0.5,
    });
  }

  playBeam(x = null, arenaWidth = 1600) {
    const nowMs = performance.now();
    if (nowMs - this.lastBeamAt < 85) return;
    this.lastBeamAt = nowMs;

    const pan = this._panFromX(x, arenaWidth);
    if (this._playCustom('beam', { gain: 0.52, pan, jitter: 0.05, sendWet: 0.08 })) return;
    this._voice({
      freq: 1240,
      freqEnd: 440,
      duration: 0.095,
      type: 'sawtooth',
      gain: 0.075,
      pan,
      filterFreq: 2600,
      sendWet: 0.35,
    });
  }

  playMortarLaunch(x = null, arenaWidth = 1600) {
    const nowMs = performance.now();
    if (nowMs - this.lastMortarLaunchAt < 80) return;
    this.lastMortarLaunchAt = nowMs;

    const pan = this._panFromX(x, arenaWidth);
    this._voice({
      freq: 195,
      freqEnd: 74,
      duration: 0.14,
      type: 'triangle',
      gain: 0.12,
      pan,
      filterFreq: 680,
      sendWet: 0.22,
    });
  }

  playMortarHit(x = null, arenaWidth = 1600) {
    const nowMs = performance.now();
    if (nowMs - this.lastMortarHitAt < 80) return;
    this.lastMortarHitAt = nowMs;

    const pan = this._panFromX(x, arenaWidth);
    this._voice({
      freq: 290,
      freqEnd: 68,
      duration: 0.18,
      type: 'sawtooth',
      gain: 0.11,
      pan,
      filterFreq: 920,
      sendWet: 0.32,
    });
  }

  playCapture(isPlayer, x = null, arenaWidth = 1600) {
    const pan = this._panFromX(x, arenaWidth);
    if (isPlayer) {
      const nowMs = performance.now();
      if (nowMs - this.lastPlayerCaptureAt < 9000) {
        this.playerCaptureCombo = Math.min(4, this.playerCaptureCombo + 1);
      } else {
        this.playerCaptureCombo = 0;
      }
      this.lastPlayerCaptureAt = nowMs;

      if (
        this._playCustom('capture-player', {
          gain: 0.85,
          pan,
          playbackRate: Math.pow(2, (this.playerCaptureCombo * 1.5) / 12),
          sendWet: 0.12,
        })
      ) {
        return;
      }

      const shift = Math.pow(2, (this.playerCaptureCombo * 2) / 12);
      const chord = [293.66, 369.99, 440.0, 587.33];
      // Warm sub-bass thump
      this._voice({
        freq: 82,
        freqEnd: 42,
        duration: 0.24,
        type: 'sine',
        gain: 0.24,
        pan: pan * 0.4,
        filterFreq: 320,
        sendWet: 0.05,
      });
      chord.forEach((n, idx) => {
        this._voice({
          freq: n * shift,
          duration: 0.34,
          type: idx === 3 ? 'sine' : 'triangle',
          gain: idx === 3 ? 0.14 : 0.17,
          delay: idx * 0.048,
          pan,
          filterFreq: 3200,
          sendWet: 0.55,
        });
      });
    } else {
      if (this._playCustom('capture-rival', { gain: 0.6, pan, sendWet: 0.08 })) return;
      const rivalNotes = [246.94, 293.66];
      rivalNotes.forEach((n, idx) => {
        this._voice({
          freq: n,
          duration: 0.22,
          type: 'triangle',
          gain: 0.09,
          delay: idx * 0.06,
          pan,
          filterFreq: 1350,
          sendWet: 0.3,
        });
      });
    }
  }

  playUpgrade(tier = 2, x = null, arenaWidth = 1600) {
    const pan = this._panFromX(x, arenaWidth);
    const hasMax = this.hasCustomSound('upgrade-max');
    if (
      this._playCustom(tier >= 3 ? ['upgrade-max', 'upgrade'] : ['upgrade'], {
        gain: 0.78,
        pan,
        playbackRate: tier >= 3 && !hasMax ? 1.12 : 1,
        sendWet: 0.12,
      })
    ) {
      return;
    }
    const notes = tier >= 3 ? [440, 587.33, 739.99, 1174.66] : [369.99, 493.88, 739.99];
    notes.forEach((n, idx) => {
      this._voice({
        freq: n,
        duration: 0.32,
        type: idx === notes.length - 1 ? 'sine' : 'triangle',
        gain: 0.16,
        delay: idx * 0.055,
        pan,
        filterFreq: 4200,
        sendWet: 0.65,
      });
    });
  }

  playZoneSpawn(type, x = null, arenaWidth = 1600) {
    const pan = this._panFromX(x, arenaWidth);
    if (this._playCustom([`zone-${type}`, 'zone-spawn'], { gain: 0.72, pan, sendWet: 0.14 })) {
      return;
    }
    if (type === 'orange') {
      this._voice({
        freq: 329.63,
        freqEnd: 659.25,
        duration: 0.36,
        type: 'triangle',
        gain: 0.14,
        pan,
        sendWet: 0.6,
      });
    } else if (type === 'green') {
      this._voice({ freq: 293.66, duration: 0.45, type: 'sine', gain: 0.13, pan, sendWet: 0.65 });
      this._voice({
        freq: 440.0,
        duration: 0.45,
        type: 'sine',
        gain: 0.11,
        delay: 0.04,
        pan,
        sendWet: 0.65,
      });
    } else {
      // Purple vortex resonant sweep
      this._voice({
        freq: 493.88,
        freqEnd: 246.94,
        duration: 0.32,
        type: 'triangle',
        gain: 0.13,
        pan,
        filterFreq: 1800,
        sendWet: 0.65,
      });
      this._voice({
        freq: 293.66,
        freqEnd: 440.0,
        duration: 0.3,
        type: 'sine',
        gain: 0.1,
        delay: 0.12,
        pan,
        sendWet: 0.65,
      });
    }
  }

  playOverdrive(isPlayer = true) {
    if (this._playCustom('overdrive', { gain: isPlayer ? 0.9 : 0.5, sendWet: 0.14 })) return;
    const scale = isPlayer ? 1 : 0.55;
    this._voice({
      freq: 92,
      freqEnd: 48,
      duration: 0.4,
      type: 'sine',
      gain: 0.28 * scale,
      filterFreq: 300,
      sendWet: 0.1,
    });
    const notes = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66];
    notes.forEach((n, idx) => {
      this._voice({
        freq: n,
        duration: 0.52,
        type: idx % 2 === 0 ? 'triangle' : 'sine',
        gain: 0.16 * scale,
        delay: idx * 0.045,
        pan: (idx % 2 === 0 ? -0.45 : 0.45),
        filterFreq: 4600,
        sendWet: 0.75,
      });
    });
  }

  playRallySet(x = null, arenaWidth = 1600) {
    const pan = this._panFromX(x, arenaWidth);
    if (this._playCustom('rally-set', { gain: 0.65, pan, sendWet: 0.08 })) return;
    this._voice({ freq: 493.88, duration: 0.11, type: 'sine', gain: 0.13, pan, sendWet: 0.4 });
    this._voice({
      freq: 739.99,
      duration: 0.14,
      type: 'sine',
      gain: 0.13,
      delay: 0.06,
      pan,
      sendWet: 0.5,
    });
  }

  playTutorialStepComplete() {
    if (this._playCustom('tutorial-step', { gain: 0.75, sendWet: 0.1 })) return;
    const notes = [587.33, 739.99, 880.0];
    notes.forEach((n, idx) => {
      this._voice({
        freq: n,
        duration: 0.24,
        type: idx === 2 ? 'sine' : 'triangle',
        gain: 0.15,
        delay: idx * 0.055,
        filterFreq: 4000,
        sendWet: 0.6,
      });
    });
  }

  playVictory() {
    if (this._playCustom('victory', { gain: 0.9, sendWet: 0.12 })) return;
    const chord = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
    chord.forEach((n, idx) => {
      this._voice({
        freq: n,
        duration: 0.72,
        type: idx < 3 ? 'triangle' : 'sine',
        gain: 0.2,
        delay: idx * 0.068,
        pan: ((idx % 3) - 1) * 0.38,
        filterFreq: 4400,
        sendWet: 0.75,
      });
    });
  }

  playDefeat() {
    if (this._playCustom('defeat', { gain: 0.85, sendWet: 0.1 })) return;
    const notes = [369.99, 329.63, 293.66, 220.0];
    notes.forEach((n, idx) => {
      this._voice({
        freq: n,
        duration: 0.44,
        type: 'triangle',
        gain: 0.15,
        delay: idx * 0.1,
        filterFreq: 1200,
        sendWet: 0.5,
      });
    });
  }

  ingestEvents(events, playerFaction, arenaWidth = 1600) {
    if (!events || events.length === 0) return;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'launch' && ev.faction === playerFaction) {
        this.playLaunch(ev.chainLength || 1, ev.sendFraction || 0.5, ev.sourceX, arenaWidth);
      } else if (ev.type === 'clash') {
        this.playClash(Boolean(ev.shielded), ev.x, arenaWidth);
      } else if (ev.type === 'shield') {
        this.playShield(ev.x, arenaWidth);
      } else if (ev.type === 'beam') {
        this.playBeam(ev.toX, arenaWidth);
      } else if (ev.type === 'mortar_launch') {
        this.playMortarLaunch(ev.fromX, arenaWidth);
      } else if (ev.type === 'mortar_hit') {
        this.playMortarHit(ev.x, arenaWidth);
      } else if (ev.type === 'capture') {
        this.playCapture(ev.newOwner === playerFaction, ev.x, arenaWidth);
      } else if (ev.type === 'upgrade') {
        if (ev.faction === playerFaction) {
          this.playUpgrade(ev.tier || 2, ev.x, arenaWidth);
        }
      } else if (ev.type === 'zone_spawn') {
        this.playZoneSpawn(ev.zoneType || ev.colorType, ev.x, arenaWidth);
      } else if (ev.type === 'overdrive_start') {
        this.playOverdrive(ev.faction === playerFaction);
      } else if (ev.type === 'rally_set' && ev.faction === playerFaction) {
        this.playRallySet(ev.targetX, arenaWidth);
      } else if (ev.type === 'game_over') {
        if (ev.status === 'victory') this.playVictory();
        else this.playDefeat();
      }
    }
  }
}
