import { AtmosphereType, DiceRollTier } from '@/types/game';

export type MusicTrackType =
  | 'tema_travessia'
  | 'tema_misterio'
  | 'tema_corte'
  | 'tema_taverna'
  | 'tema_convento'
  | 'tema_perseguicao'
  | 'silencio';

export type SoundboardSfxId =
  | 'espadas'
  | 'trovao'
  | 'tiro_polvora'
  | 'taverna_brinde'
  | 'porta_rangendo'
  | 'grilo'
  | 'trombeta_real';

export interface AudioEngineState {
  currentAtmosphere: AtmosphereType;
  currentMusic: MusicTrackType;
  isMuted: boolean;
  masterVolume: number;
  musicVolume: number;
  ambienceVolume: number;
  sfxVolume: number;
  isAudioUnlocked: boolean;
  isVoiceDucking: boolean;
}

/**
 * WebAudioAtmosphereEngine
 *
 * Sintetizador procedural em tempo real usando a Web Audio API nativa.
 * Arquitetura de 3 barramentos com compressor master e sequenciador musical oitocentista (1808):
 *
 * BARRAMENTOS:
 * - musicGain    -> masterGain
 * - ambienceGain -> masterGain
 * - sfxGain      -> masterGain
 * - masterGain   -> DynamicsCompressorNode -> ctx.destination
 *
 * TEMAS MUSICAIS HISTÓRICOS (Procedurais nativos, sem MP3 externo):
 * - 'tema_travessia': Travessia do Atlântico (Cravo barroco arpejado + cordas graves em Ré menor)
 * - 'tema_misterio': Sombras no Paiol (Pizzicato tenso + viola da gamba em Sol menor)
 * - 'tema_corte': Minueto do Paço Real (Cravo de câmara e flauta doce em Fá maior)
 * - 'tema_taverna': Cais de Belém / Taverna (Viola luso-brasileira dedilhada em compasso náutico)
 * - 'silencio': Silêncio musical
 *
 * AMBIÊNCIAS PROCEDURAIS:
 * - 'mar_caravela': Vagas oceânicas profundas + marulho + rangidos periódicos de vigas de carvalho
 * - 'chuva_lisboa': Precipitação contínua + pingos d'água estocásticos em pedra
 * - 'salao_corte': Drone ressonante grave abafado + eco de corte
 * - 'porto_noite': Brisa noturna litorânea em baixa frequência
 *
 * EFEITOS SONOROS TÁTEIS (SFX):
 * - playDiceRollSound(): Chacoalhar na mão + rolagem na madeira de mogno (0ms-550ms)
 * - playDiceImpact(freq, intensity, pan): Pouso de cada dado individual com StereoPanner real (650ms, 1200ms, 1750ms)
 * - playDiceRevealSound(tier): Clímax harmônico condizente com a categoria histórica
 * - playWaxSeal(): Sinete de latão prensando cera carmesim quente com alfinete
 * - playParchment(): Ruído tátil de pergaminho de algodão/trapo sendo desdobrado
 * - playSuspenseTone(): Pulso tenso pré-rolagem
 * - playQuillScratch(): Pena de ganso riscando papel com tinta ferrogálica
 */
export class WebAudioAtmosphereEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicChamberInput: GainNode | null = null;
  private musicSessionGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceSessionGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private currentAtmosphere: AtmosphereType = 'silencio';
  private currentMusic: MusicTrackType = 'silencio';
  private isMuted: boolean = false;
  private masterVolume: number = 0.5;
  private musicVolume: number = 0.4;
  private ambienceVolume: number = 0.35;
  private sfxVolume: number = 0.7;
  private isAudioUnlocked: boolean = false;

  // Gerenciamento de nós ativos e temporizadores
  private activeAmbienceNodes: { stop?: () => void; disconnect: () => void }[] = [];
  private ambienceTimers: any[] = [];
  private musicTimers: any[] = [];
  private activeMusicNodes: { stop?: () => void; disconnect: () => void }[] = [];
  private activeVoiceIds: Set<string> = new Set();
  private lastDiceRollAtMs: number = 0;

  // Inscrições de ouvintes de estado
  private subscribers: Set<(state: AudioEngineState) => void> = new Set();

  private getDuckFactor(): number {
    return this.activeVoiceIds.size > 0 ? 0.12 : 1;
  }

  constructor() {
    // Inicialização sob demanda
  }

  // =========================================================================
  // INICIALIZAÇÃO E BARRAMENTOS DE ÁUDIO
  // =========================================================================

  private initContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        // Compressor de dinâmica final (previne distorções e clipping)
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(24, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(4.0, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.25, this.ctx.currentTime);
        this.compressor.connect(this.ctx.destination);

        // Barramento Master
        this.masterGain = this.ctx.createGain();
        const effectiveMaster = this.isMuted ? 0 : this.masterVolume;
        this.masterGain.gain.setValueAtTime(effectiveMaster, this.ctx.currentTime);
        this.masterGain.connect(this.compressor);

        // Barramento de Música + Câmara Acústica Oitocentista (Warmth + Delay sutil)
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.setValueAtTime(
          this.musicVolume * this.getDuckFactor(),
          this.ctx.currentTime
        );
        this.musicGain.connect(this.masterGain);

        this.musicChamberInput = this.ctx.createGain();
        this.musicChamberInput.gain.setValueAtTime(1.0, this.ctx.currentTime);

        const chamberWarmth = this.ctx.createBiquadFilter();
        chamberWarmth.type = 'lowpass';
        chamberWarmth.frequency.setValueAtTime(2800, this.ctx.currentTime);
        chamberWarmth.Q.setValueAtTime(0.6, this.ctx.currentTime);

        const chamberDelay = this.ctx.createDelay(1.0);
        chamberDelay.delayTime.setValueAtTime(0.185, this.ctx.currentTime);
        const chamberFeedback = this.ctx.createGain();
        chamberFeedback.gain.setValueAtTime(0.22, this.ctx.currentTime);
        const chamberEchoFilter = this.ctx.createBiquadFilter();
        chamberEchoFilter.type = 'lowpass';
        chamberEchoFilter.frequency.setValueAtTime(1450, this.ctx.currentTime);
        const chamberWetGain = this.ctx.createGain();
        chamberWetGain.gain.setValueAtTime(0.24, this.ctx.currentTime);

        this.musicChamberInput.connect(chamberWarmth);
        chamberWarmth.connect(this.musicGain);

        this.musicChamberInput.connect(chamberDelay);
        chamberDelay.connect(chamberEchoFilter);
        chamberEchoFilter.connect(chamberWetGain);
        chamberWetGain.connect(this.musicGain);
        chamberEchoFilter.connect(chamberFeedback);
        chamberFeedback.connect(chamberDelay);

        // Barramento de Ambiência
        this.ambienceGain = this.ctx.createGain();
        this.ambienceGain.gain.setValueAtTime(
          this.ambienceVolume * this.getDuckFactor(),
          this.ctx.currentTime
        );
        this.ambienceGain.connect(this.masterGain);

        // Barramento de SFX
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
        this.sfxGain.connect(this.masterGain);
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public async unlockAudio(): Promise<boolean> {
    this.initContext();
    if (!this.ctx) return false;

    try {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      // Micro-pulso silencioso para assegurar autorização de áudio em navegadores mobile
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.00001, this.ctx.currentTime);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.005);
      this.isAudioUnlocked = true;
      this.notifyState();
      return true;
    } catch (e) {
      return false;
    }
  }

  // =========================================================================
  // GESTÃO DE ESTADO E INSCRIÇÕES
  // =========================================================================

  public getState(): AudioEngineState {
    return {
      currentAtmosphere: this.currentAtmosphere,
      currentMusic: this.currentMusic,
      isMuted: this.isMuted,
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      ambienceVolume: this.ambienceVolume,
      sfxVolume: this.sfxVolume,
      isAudioUnlocked: this.isAudioUnlocked,
      isVoiceDucking: this.activeVoiceIds.size > 0,
    };
  }

  public subscribe(cb: (state: AudioEngineState) => void): () => void {
    this.subscribers.add(cb);
    try {
      cb(this.getState());
    } catch (e) {}
    return () => {
      this.subscribers.delete(cb);
    };
  }

  private notifyState() {
    const s = this.getState();
    this.subscribers.forEach((cb) => {
      try {
        cb(s);
      } catch (e) {}
    });
  }

  // =========================================================================
  // CONTROLE DE VOLUMES E MUTE
  // =========================================================================

  public setVolume(val: number) {
    this.setMasterVolume(val);
  }

  public setMasterVolume(val: number) {
    this.masterVolume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      const target = this.isMuted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
    this.notifyState();
  }

  public setMusicVolume(val: number) {
    this.musicVolume = Math.max(0, Math.min(1, val));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicVolume * this.getDuckFactor(),
        this.ctx.currentTime,
        0.05
      );
    }
    this.notifyState();
  }

  public setAmbienceVolume(val: number) {
    this.ambienceVolume = Math.max(0, Math.min(1, val));
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(
        this.ambienceVolume * this.getDuckFactor(),
        this.ctx.currentTime,
        0.05
      );
    }
    this.notifyState();
  }

  public setVoiceDucking(sourceId: string, isDucking: boolean) {
    if (isDucking) {
      this.activeVoiceIds.add(sourceId);
    } else {
      this.activeVoiceIds.delete(sourceId);
    }

    const factor = this.getDuckFactor();
    if (this.ctx) {
      if (this.musicGain) {
        this.musicGain.gain.setTargetAtTime(
          this.musicVolume * factor,
          this.ctx.currentTime,
          0.12
        );
      }
      if (this.ambienceGain) {
        this.ambienceGain.gain.setTargetAtTime(
          this.ambienceVolume * factor,
          this.ctx.currentTime,
          0.12
        );
      }
    }
    this.notifyState();
  }

  public setSfxVolume(val: number) {
    this.sfxVolume = Math.max(0, Math.min(1, val));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.05);
    }
    this.notifyState();
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      const target = this.isMuted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
    this.notifyState();
    return this.isMuted;
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getAmbienceVolume(): number {
    return this.ambienceVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public getCurrentAtmosphere(): AtmosphereType {
    return this.currentAtmosphere;
  }

  public getCurrentMusic(): MusicTrackType {
    return this.currentMusic;
  }

  // =========================================================================
  // SEQUENCIADOR E SINTETIZADOR MUSICAL PROCEDURAL (1808)
  // =========================================================================

  private getMusicTarget(): AudioNode | null {
    return this.musicSessionGain || this.musicChamberInput || this.musicGain;
  }

  private getAmbienceTarget(): AudioNode | null {
    return this.ambienceSessionGain || this.ambienceGain;
  }

  private retireMusicSession(fadeOut = true) {
    for (const t of this.musicTimers) {
      clearInterval(t);
      clearTimeout(t);
    }
    this.musicTimers = [];

    const oldNodes = this.activeMusicNodes;
    const oldSessionGain = this.musicSessionGain;
    this.activeMusicNodes = [];
    this.musicSessionGain = null;

    if (fadeOut && oldSessionGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        oldSessionGain.gain.cancelScheduledValues(now);
        oldSessionGain.gain.setTargetAtTime(0.0001, now, 0.1);
      } catch {}
      setTimeout(() => {
        for (const node of oldNodes) {
          try {
            if (node.stop) node.stop();
            node.disconnect();
          } catch {}
        }
        try {
          oldSessionGain.disconnect();
        } catch {}
      }, 420);
      return;
    }

    for (const node of oldNodes) {
      try {
        if (node.stop) node.stop();
        node.disconnect();
      } catch {}
    }
    try {
      oldSessionGain?.disconnect();
    } catch {}
  }

  public playMusic(track: MusicTrackType) {
    this.initContext();
    this.retireMusicSession(true);

    this.currentMusic = track;
    this.notifyState();

    if (track === 'silencio' || !this.ctx || !this.musicGain) return;

    const now = this.ctx.currentTime;
    const sessionGain = this.ctx.createGain();
    sessionGain.gain.setValueAtTime(0.001, now);
    sessionGain.gain.setTargetAtTime(1.0, now, 0.16);
    sessionGain.connect(this.musicChamberInput || this.musicGain);
    this.musicSessionGain = sessionGain;

    switch (track) {
      case 'tema_travessia':
        this.startTemaTravessia();
        break;
      case 'tema_misterio':
        this.startTemaMisterio();
        break;
      case 'tema_corte':
        this.startTemaCorte();
        break;
      case 'tema_taverna':
        this.startTemaTaverna();
        break;
      case 'tema_convento':
        this.startTemaConvento();
        break;
      case 'tema_perseguicao':
        this.startTemaPerseguicao();
        break;
    }
  }

  public stopMusic() {
    this.retireMusicSession(true);
    this.currentMusic = 'silencio';
    this.notifyState();
  }

  /**
   * TEMA 1: Travessia do Atlântico ('tema_travessia')
   * Ré menor melancólico e solene (Cravo oitocentista arpejado + cordas graves)
   */
  private startTemaTravessia() {
    if (!this.ctx || !this.musicGain) return;

    // Progressão harmônica em 6/8: Dm -> Bb -> F -> A7
    const chords = [
      { bass: 73.42, notes: [146.83, 174.61, 220.0, 293.66, 349.23, 440.0] }, // Dm
      { bass: 58.27, notes: [116.54, 174.61, 233.08, 293.66, 349.23, 466.16] }, // Bb
      { bass: 87.31, notes: [174.61, 220.0, 261.63, 349.23, 440.0, 523.25] }, // F
      { bass: 55.0, notes: [110.0, 164.81, 220.0, 277.18, 329.63, 440.0] }, // A7
    ];

    let chordIdx = 0;
    let arpeggioStep = 0;
    const stepIntervalMs = 380;

    const tick = () => {
      if (!this.ctx || !this.musicGain || this.currentMusic !== 'tema_travessia') return;
      const now = this.ctx.currentTime;
      const currentChord = chords[chordIdx];

      // Baixo de cordas sustentado no início de cada compasso (a cada 6 passos)
      if (arpeggioStep === 0) {
        this.synthesizeBowedString(now, currentChord.bass, 2.2, 0.22);
      }

      // Cravo arpejado (padrão quebrado clássico)
      const noteIdx = [0, 1, 2, 4, 3, 1][arpeggioStep % 6];
      const freq = currentChord.notes[noteIdx % currentChord.notes.length];
      this.synthesizeHarpsichordPluck(now, freq, 0.16);

      arpeggioStep++;
      if (arpeggioStep >= 6) {
        arpeggioStep = 0;
        chordIdx = (chordIdx + 1) % chords.length;
      }
    };

    tick();
    const timer = setInterval(tick, stepIntervalMs);
    this.musicTimers.push(timer);
  }

  /**
   * TEMA 2: Sombras no Paiol ('tema_misterio')
   * Pizzicato grave tenso + viola da gamba e arpejos discretos em Sol menor
   */
  private startTemaMisterio() {
    if (!this.ctx || !this.musicGain) return;

    // Escala menor harmônica / mistério (Gm): G2, Bb2, C3, C#3, D3, F3
    const bassline = [98.0, 116.54, 130.81, 138.59, 146.83, 138.59, 116.54, 98.0];
    const highMotif = [392.0, 466.16, 523.25, 587.33, 466.16, 392.0, 369.99, 392.0];
    let step = 0;
    const stepIntervalMs = 520;

    const tick = () => {
      if (!this.ctx || !this.musicGain || this.currentMusic !== 'tema_misterio') return;
      const now = this.ctx.currentTime;

      // Pizzicato grave pontual
      const bFreq = bassline[step % bassline.length];
      this.synthesizePizzicato(now, bFreq, 0.25);

      // Frase sutil de viola da gamba em contratempo
      if (step % 2 === 1) {
        const hFreq = highMotif[(step >> 1) % highMotif.length];
        this.synthesizeBowedString(now, hFreq, 1.1, 0.14);
      }

      step++;
    };

    tick();
    const timer = setInterval(tick, stepIntervalMs);
    this.musicTimers.push(timer);
  }

  /**
   * TEMA 3: Minueto do Paço Real ('tema_corte')
   * Minueto cortesão em Fá maior (Cravo de câmara e flauta doce barroca em 3/4)
   */
  private startTemaCorte() {
    if (!this.ctx || !this.musicGain) return;

    const melody = [
      { f: 349.23, d: 0.4 }, // F4
      { f: 392.0, d: 0.4 }, // G4
      { f: 440.0, d: 0.4 }, // A4
      { f: 523.25, d: 0.8 }, // C5
      { f: 440.0, d: 0.4 }, // A4
      { f: 349.23, d: 0.6 }, // F4
      { f: 329.63, d: 0.3 }, // E4
      { f: 349.23, d: 0.9 }, // F4
    ];

    const accompaniment = [
      [174.61, 261.63, 349.23], // F
      [174.61, 261.63, 349.23],
      [130.81, 196.0, 261.63], // C
      [146.83, 220.0, 349.23], // Dm
    ];

    let beat = 0;
    const beatIntervalMs = 460;

    const tick = () => {
      if (!this.ctx || !this.musicGain || this.currentMusic !== 'tema_corte') return;
      const now = this.ctx.currentTime;

      // Acompanhamento de cravo da corte
      const chord = accompaniment[Math.floor(beat / 3) % accompaniment.length];
      if (beat % 3 === 0) {
        this.synthesizeHarpsichordPluck(now, chord[0], 0.18);
      } else {
        this.synthesizeHarpsichordPluck(now, chord[1], 0.12);
        this.synthesizeHarpsichordPluck(now + 0.02, chord[2], 0.12);
      }

      // Flauta barroca ornamental
      const mNote = melody[beat % melody.length];
      this.synthesizeBaroqueFlute(now, mNote.f, mNote.d, 0.18);

      beat++;
    };

    tick();
    const timer = setInterval(tick, beatIntervalMs);
    this.musicTimers.push(timer);
  }

  /**
   * TEMA 4: Cais de Belém / Taverna ('tema_taverna')
   * Viola de arame / alaúde luso-brasileira dedilhada em compasso animado (6/8 marítimo)
   */
  private startTemaTaverna() {
    if (!this.ctx || !this.musicGain) return;

    const strumPatterns = [
      [110.0, 164.81, 220.0, 261.63, 329.63], // Am
      [82.41, 123.47, 164.81, 246.94, 329.63], // E
      [146.83, 220.0, 293.66, 349.23, 440.0], // Dm
      [110.0, 164.81, 220.0, 261.63, 329.63], // Am
    ];

    let bar = 0;
    let subBeat = 0;
    const subBeatMs = 210;

    const tick = () => {
      if (!this.ctx || !this.musicGain || this.currentMusic !== 'tema_taverna') return;
      const now = this.ctx.currentTime;
      const chord = strumPatterns[bar % strumPatterns.length];

      if (subBeat === 0) {
        chord.forEach((freq, idx) => {
          this.synthesizeLutePluck(now + idx * 0.014, freq, 0.2);
        });
        this.playWoodDieClick(now, 160, 0.5);
      } else if (subBeat === 2 || subBeat === 3 || subBeat === 5) {
        const pickFreq = chord[(subBeat + 1) % chord.length];
        this.synthesizeLutePluck(now, pickFreq, 0.14);
      }

      subBeat++;
      if (subBeat >= 6) {
        subBeat = 0;
        bar++;
      }
    };

    tick();
    const timer = setInterval(tick, subBeatMs);
    this.musicTimers.push(timer);
  }

  /**
   * TEMA 5: Vésperas do Convento ('tema_convento')
   * Órgão sacro suave em Ré dórico + ressonância coral discreta
   */
  private startTemaConvento() {
    if (!this.ctx || !this.musicGain) return;

    const organChords = [
      [146.83, 220.0, 293.66, 349.23], // Dm
      [130.81, 196.0, 261.63, 329.63], // C
      [116.54, 174.61, 233.08, 293.66], // Bb
      [110.0, 164.81, 220.0, 261.63], // Am
    ];

    let step = 0;
    const stepMs = 2600;

    const tick = () => {
      if (!this.ctx || !this.musicGain || this.currentMusic !== 'tema_convento') return;
      const now = this.ctx.currentTime;
      const chord = organChords[step % organChords.length];
      chord.forEach((freq, i) => {
        this.synthesizeOrganPad(now + i * 0.04, freq, 2.5, i === 0 ? 0.14 : 0.08);
      });
      if (step % 2 === 1) {
        this.synthesizeBaroqueFlute(now + 0.6, chord[3] * 1.5, 1.4, 0.08);
      }
      step++;
    };

    tick();
    const timer = setInterval(tick, stepMs);
    this.musicTimers.push(timer);
  }

  /**
   * TEMA 6: Fuga pelas Vielas ('tema_perseguicao')
   * Ostinato urgente de cordas graves e cravo agitado em Lá menor
   */
  private startTemaPerseguicao() {
    if (!this.ctx || !this.musicGain) return;

    const ostinato = [110.0, 130.81, 164.81, 174.61, 164.81, 130.81, 146.83, 123.47];
    let step = 0;
    const stepMs = 240;

    const tick = () => {
      if (!this.ctx || !this.musicGain || this.currentMusic !== 'tema_perseguicao') return;
      const now = this.ctx.currentTime;
      const freq = ostinato[step % ostinato.length];

      this.synthesizePizzicato(now, freq, step % 4 === 0 ? 0.24 : 0.15);
      if (step % 2 === 0) {
        this.synthesizeHarpsichordPluck(now, freq * 2, 0.11);
      }
      if (step % 8 === 0) {
        this.synthesizeBowedString(now, freq * 0.5, 1.7, 0.18);
      }
      step++;
    };

    tick();
    const timer = setInterval(tick, stepMs);
    this.musicTimers.push(timer);
  }

  // =========================================================================
  // INSTRUMENTOS PROCEDURAIS (TIMBRES DE ÉPOCA)
  // =========================================================================

  private synthesizeHarpsichordPluck(time: number, freq: number, amplitude: number) {
    const target = this.getMusicTarget();
    if (!this.ctx || !target) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.005, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, freq * 3.1), time);
    filter.Q.setValueAtTime(1.1, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amplitude * 0.9, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.8);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.85);
    osc2.stop(time + 0.85);

    this.activeMusicNodes.push(osc1, osc2, filter, gain);
  }

  private synthesizeBowedString(
    time: number,
    freq: number,
    duration: number,
    amplitude: number
  ) {
    const target = this.getMusicTarget();
    if (!this.ctx || !target) return;

    const osc = this.ctx.createOscillator();
    const oscSoft = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    oscSoft.type = 'triangle';
    oscSoft.frequency.setValueAtTime(freq * 1.003, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(210, freq * 2.1), time);
    filter.Q.setValueAtTime(0.9, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amplitude * 0.85, time + 0.28);
    gain.gain.setValueAtTime(amplitude * 0.72, time + duration * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

    osc.connect(filter);
    oscSoft.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    osc.start(time);
    oscSoft.start(time);
    osc.stop(time + duration + 0.05);
    oscSoft.stop(time + duration + 0.05);

    this.activeMusicNodes.push(osc, oscSoft, filter, gain);
  }

  private synthesizePizzicato(time: number, freq: number, amplitude: number) {
    const target = this.getMusicTarget();
    if (!this.ctx || !target) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.96), time + 0.28);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 2.3, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amplitude, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.4);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    osc.start(time);
    osc.stop(time + 0.42);

    this.activeMusicNodes.push(osc, filter, gain);
  }

  private synthesizeBaroqueFlute(
    time: number,
    freq: number,
    duration: number,
    amplitude: number
  ) {
    const target = this.getMusicTarget();
    if (!this.ctx || !target) return;

    const osc = this.ctx.createOscillator();
    const vibrato = this.ctx.createOscillator();
    const vibratoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    vibrato.frequency.setValueAtTime(4.5, time);
    vibratoGain.gain.setValueAtTime(1.9, time);
    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc.frequency);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 2.4, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amplitude * 0.85, time + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    osc.start(time);
    vibrato.start(time);
    osc.stop(time + duration + 0.05);
    vibrato.stop(time + duration + 0.05);

    this.activeMusicNodes.push(osc, vibrato, vibratoGain, filter, gain);
  }

  private synthesizeLutePluck(time: number, freq: number, amplitude: number) {
    const target = this.getMusicTarget();
    if (!this.ctx || !target) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 2.4, time);
    filter.Q.setValueAtTime(1.1, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amplitude, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.48);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    osc.start(time);
    osc.stop(time + 0.52);

    this.activeMusicNodes.push(osc, filter, gain);
  }

  private synthesizeOrganPad(
    time: number,
    freq: number,
    duration: number,
    amplitude: number
  ) {
    const target = this.getMusicTarget();
    if (!this.ctx || !target) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amplitude, time + 0.45);
    gain.gain.setValueAtTime(amplitude * 0.9, time + duration - 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.05);
    osc2.stop(time + duration + 0.05);

    this.activeMusicNodes.push(osc1, osc2, filter, gain);
  }

  // =========================================================================
  // ATMOSFERAS SONORAS PROCEDURAIS
  // =========================================================================

  private retireAmbienceSession(fadeOut = true) {
    for (const t of this.ambienceTimers) {
      clearInterval(t);
      clearTimeout(t);
    }
    this.ambienceTimers = [];

    const oldNodes = this.activeAmbienceNodes;
    const oldSessionGain = this.ambienceSessionGain;
    this.activeAmbienceNodes = [];
    this.ambienceSessionGain = null;

    if (fadeOut && oldSessionGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        oldSessionGain.gain.cancelScheduledValues(now);
        oldSessionGain.gain.setTargetAtTime(0.0001, now, 0.12);
      } catch {}
      setTimeout(() => {
        for (const node of oldNodes) {
          try {
            if (node.stop) node.stop();
            node.disconnect();
          } catch {}
        }
        try {
          oldSessionGain.disconnect();
        } catch {}
      }, 460);
      return;
    }

    for (const node of oldNodes) {
      try {
        if (node.stop) node.stop();
        node.disconnect();
      } catch {}
    }
    try {
      oldSessionGain?.disconnect();
    } catch {}
  }

  public play(atmosphere: AtmosphereType) {
    this.initContext();
    this.retireAmbienceSession(true);

    this.currentAtmosphere = atmosphere;
    this.notifyState();

    if (atmosphere === 'silencio' || !this.ctx || !this.ambienceGain) return;

    const now = this.ctx.currentTime;
    const sessionGain = this.ctx.createGain();
    sessionGain.gain.setValueAtTime(0.001, now);
    sessionGain.gain.setTargetAtTime(1.0, now, 0.24);
    sessionGain.connect(this.ambienceGain);
    this.ambienceSessionGain = sessionGain;

    switch (atmosphere) {
      case 'mar_caravela':
        this.buildOceanWaves();
        break;
      case 'chuva_lisboa':
        this.buildRainLisbon();
        break;
      case 'salao_corte':
        this.buildCourtDrone();
        break;
      case 'porto_noite':
        this.buildNightPort();
        break;
      case 'igreja_convento':
        this.buildConventSanctuary();
        break;
      case 'tensao_perseguicao':
        this.buildTensionPursuit();
        break;
    }
  }

  public stopAmbience() {
    this.retireAmbienceSession(true);
    this.currentAtmosphere = 'silencio';
    this.notifyState();
  }

  public stop() {
    this.stopAmbience();
    this.stopMusic();
  }

  private createPinkNoiseBuffer(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const sampleRate = this.ctx.sampleRate;
    const bufferSize = Math.floor(seconds * sampleRate);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return noiseBuffer;
  }

  private buildOceanWaves() {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target) return;

    const now = this.ctx.currentTime;
    const noiseBuffer = this.createPinkNoiseBuffer(4);
    if (!noiseBuffer) return;

    const waveNoise = this.ctx.createBufferSource();
    waveNoise.buffer = noiseBuffer;
    waveNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.Q.setValueAtTime(1.4, now);

    const waveGain = this.ctx.createGain();
    waveGain.gain.setValueAtTime(0.32, now);

    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.11, now);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(190, now);

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    waveNoise.connect(filter);
    filter.connect(waveGain);
    waveGain.connect(target);

    waveNoise.start(now);
    lfo.start(now);

    this.activeAmbienceNodes.push(waveNoise, lfo, filter, waveGain, lfoGain);

    const scheduleTimberCreak = () => {
      const delay = 5200 + Math.random() * 5500;
      const timer = setTimeout(() => {
        this.triggerTimberCreak();
        scheduleTimberCreak();
      }, delay);
      this.ambienceTimers.push(timer);
    };
    scheduleTimberCreak();
  }

  private triggerTimberCreak() {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target || this.isMuted) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    const baseFreq = 260 + (Math.random() * 80 - 40);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.linearRampToValueAtTime(baseFreq * 1.06, now + 0.35);
    osc.frequency.linearRampToValueAtTime(baseFreq * 0.94, now + 0.72);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(baseFreq * 1.2, now);
    filter.Q.setValueAtTime(6, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.038, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    osc.start(now);
    osc.stop(now + 0.8);
  }

  private buildRainLisbon() {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target) return;

    const now = this.ctx.currentTime;
    const noiseBuffer = this.createPinkNoiseBuffer(3);
    if (!noiseBuffer) return;

    const rainSource = this.ctx.createBufferSource();
    rainSource.buffer = noiseBuffer;
    rainSource.loop = true;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(920, now);
    bandpass.Q.setValueAtTime(0.55, now);

    const rainGain = this.ctx.createGain();
    rainGain.gain.setValueAtTime(0.28, now);

    rainSource.connect(bandpass);
    bandpass.connect(rainGain);
    rainGain.connect(target);

    rainSource.start(now);
    this.activeAmbienceNodes.push(rainSource, bandpass, rainGain);

    const scheduleDrop = () => {
      const delay = 480 + Math.random() * 900;
      const timer = setTimeout(() => {
        this.triggerRaindrop();
        scheduleDrop();
      }, delay);
      this.ambienceTimers.push(timer);
    };
    scheduleDrop();
  }

  private triggerRaindrop() {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target || this.isMuted) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const startFreq = 1350 + Math.random() * 550;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.48, now + 0.04);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(target);

    osc.start(now);
    osc.stop(now + 0.06);
  }

  private buildCourtDrone() {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target) return;

    const now = this.ctx.currentTime;
    const noiseBuffer = this.createPinkNoiseBuffer(3.5);
    if (noiseBuffer) {
      const hallAir = this.ctx.createBufferSource();
      hallAir.buffer = noiseBuffer;
      hallAir.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(310, now);
      filter.Q.setValueAtTime(0.9, now);

      const airGain = this.ctx.createGain();
      airGain.gain.setValueAtTime(0.14, now);

      hallAir.connect(filter);
      filter.connect(airGain);
      airGain.connect(target);
      hallAir.start(now);
      this.activeAmbienceNodes.push(hallAir, filter, airGain);
    }

    const warmPad = this.ctx.createOscillator();
    warmPad.type = 'sine';
    warmPad.frequency.setValueAtTime(130.81, now);
    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.045, now);
    warmPad.connect(padGain);
    padGain.connect(target);
    warmPad.start(now);
    this.activeAmbienceNodes.push(warmPad, padGain);
  }

  private buildNightPort() {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target) return;

    const now = this.ctx.currentTime;
    const noiseBuffer = this.createPinkNoiseBuffer(4);
    if (!noiseBuffer) return;

    const windSource = this.ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    filter.Q.setValueAtTime(0.8, now);

    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.08, now);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);

    windSource.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    windSource.start(now);
    lfo.start(now);
    this.activeAmbienceNodes.push(windSource, lfo, lfoGain, filter, gain);

    const scheduleHarborBell = () => {
      const delay = 6500 + Math.random() * 5500;
      const timer = setTimeout(() => {
        this.triggerDistantBell(392.0, 0.025, 2.2);
        scheduleHarborBell();
      }, delay);
      this.ambienceTimers.push(timer);
    };
    scheduleHarborBell();
  }

  private buildConventSanctuary() {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target) return;

    const now = this.ctx.currentTime;
    const noiseBuffer = this.createPinkNoiseBuffer(4);
    if (noiseBuffer) {
      const air = this.ctx.createBufferSource();
      air.buffer = noiseBuffer;
      air.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(210, now);
      filter.Q.setValueAtTime(1.3, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.15, now);

      air.connect(filter);
      filter.connect(gain);
      gain.connect(target);
      air.start(now);
      this.activeAmbienceNodes.push(air, filter, gain);
    }

    const scheduleChime = () => {
      const delay = 5800 + Math.random() * 5000;
      const timer = setTimeout(() => {
        this.triggerDistantBell(293.66, 0.032, 3.0);
        scheduleChime();
      }, delay);
      this.ambienceTimers.push(timer);
    };
    scheduleChime();
  }

  private buildTensionPursuit() {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target) return;

    const now = this.ctx.currentTime;
    const noiseBuffer = this.createPinkNoiseBuffer(3);
    if (noiseBuffer) {
      const gust = this.ctx.createBufferSource();
      gust.buffer = noiseBuffer;
      gust.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.Q.setValueAtTime(1.1, now);

      const lfo = this.ctx.createOscillator();
      lfo.frequency.setValueAtTime(0.28, now);
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(160, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);

      gust.connect(filter);
      filter.connect(gain);
      gain.connect(target);

      gust.start(now);
      lfo.start(now);
      this.activeAmbienceNodes.push(gust, lfo, lfoGain, filter, gain);
    }

    const pulseTimer = setInterval(() => {
      const t = this.getAmbienceTarget();
      if (!this.ctx || !t || this.isMuted || this.currentAtmosphere !== 'tensao_perseguicao') {
        return;
      }
      const pNow = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(68, pNow);
      osc.frequency.exponentialRampToValueAtTime(40, pNow + 0.16);
      g.gain.setValueAtTime(0.001, pNow);
      g.gain.linearRampToValueAtTime(0.06, pNow + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, pNow + 0.22);
      osc.connect(g);
      g.connect(t);
      osc.start(pNow);
      osc.stop(pNow + 0.25);
    }, 950);
    this.ambienceTimers.push(pulseTimer);
  }

  private triggerDistantBell(freq: number, amplitude: number, decaySec: number) {
    const target = this.getAmbienceTarget();
    if (!this.ctx || !target || this.isMuted) return;

    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amplitude, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(target);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + decaySec + 0.05);
    osc2.stop(now + decaySec + 0.05);
  }

  // =========================================================================
  // EFEITOS SONOROS TÁTEIS (SFX PROCEDURAIS HISTÓRICOS 1808)
  // =========================================================================

  public playWoodDieClick(time: number, freq: number, intensity: number = 1, pan: number = 0) {
    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = Math.random() > 0.5 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.35), time + 0.045);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 1.2, time);
    filter.Q.setValueAtTime(3.5, time);

    const targetGain = Math.min(0.85, 0.4 * intensity);
    gain.gain.setValueAtTime(targetGain, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    osc.connect(filter);
    filter.connect(gain);

    this.connectWithPan(gain, this.sfxGain, pan);

    osc.start(time);
    osc.stop(time + 0.05);
  }

  private playFeltBoneImpact(
    time: number,
    baseFreq: number,
    intensity: number = 1,
    pan: number = 0
  ) {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    // Corpo grave do impacto na madeira forrada com feltro
    const bodyOsc = this.ctx.createOscillator();
    const bodyFilter = this.ctx.createBiquadFilter();
    const bodyGain = this.ctx.createGain();

    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(baseFreq, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(48, baseFreq * 0.42), time + 0.055);

    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(Math.min(1800, baseFreq * 2.1), time);
    bodyFilter.Q.setValueAtTime(1.4, time);

    const safeIntensity = Math.max(0.08, Math.min(1.2, intensity));
    bodyGain.gain.setValueAtTime(0.001, time);
    bodyGain.gain.linearRampToValueAtTime(0.32 * safeIntensity, time + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.065);

    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    this.connectWithPan(bodyGain, this.sfxGain, pan);

    bodyOsc.start(time);
    bodyOsc.stop(time + 0.075);

    // Transiente seco de osso/marfim
    this.playWoodDieClick(time, baseFreq * 2.15, safeIntensity * 0.72, pan);
  }

  private playFeltShakeBurst(time: number, duration: number = 0.14, intensity: number = 0.25) {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const sampleRate = this.ctx.sampleRate;
    const bufferSize = Math.max(64, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, time);
    filter.Q.setValueAtTime(1.5, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.14 * intensity, time + duration * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(time);
  }

  /**
   * Sequência orgânica de 3d6 de osso/madeira quicando no feltro:
   * - Chacoalhar inicial (0ms–220ms)
   * - 3 pousos assíncronos (~420ms, ~680ms, ~950ms) com micro-quique secundário
   * - Proteção anti-spam (>= 180ms) e respeito a isMuted / sfxVolume
   */
  public playNaturalDiceSequence() {
    if (this.isMuted || this.sfxVolume <= 0) return;

    const nowMs = Date.now();
    if (nowMs - this.lastDiceRollAtMs < 180) return;
    this.lastDiceRollAtMs = nowMs;

    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const now = this.ctx.currentTime;

    // Fase 1: Chacoalhar orgânico de dados de osso na mão/copo (0ms - 220ms)
    this.playFeltShakeBurst(now, 0.19, 0.9);
    for (let i = 0; i < 4; i++) {
      const t = now + 0.02 + i * 0.052 + Math.random() * 0.012;
      const freq = 420 + Math.random() * 210;
      const pan = (Math.random() - 0.5) * 0.35;
      this.playWoodDieClick(t, freq, 0.38 + i * 0.06, pan);
    }

    // Fase 2: 3 pousos assíncronos no feltro/madeira (~420ms, ~680ms, ~950ms) com micro-quique
    const landings = [
      { delaySec: 0.42, freq: 215 + Math.random() * 35, pan: -0.35, bounceOffset: 0.058 },
      { delaySec: 0.68, freq: 245 + Math.random() * 35, pan: 0.04, bounceOffset: 0.062 },
      { delaySec: 0.95, freq: 195 + Math.random() * 30, pan: 0.36, bounceOffset: 0.068 },
    ];

    landings.forEach((landing, idx) => {
      const tMain = now + landing.delaySec;
      const intensity = 0.85 - idx * 0.06;
      this.playFeltBoneImpact(tMain, landing.freq, intensity, landing.pan);
      // Micro-quique secundário mais leve e agudo
      this.playFeltBoneImpact(
        tMain + landing.bounceOffset,
        landing.freq * 1.24,
        intensity * 0.36,
        landing.pan * 0.85
      );
    });
  }

  public playDiceRollSound() {
    this.playNaturalDiceSequence();
  }

  public playDiceRoll(options?: { count?: number; intensity?: number }) {
    this.playDiceRollSound();
  }

  public playDiceImpact(frequency: number = 155, intensity: number = 0.8, pan: number = 0) {
    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const now = this.ctx.currentTime;
    this.playWoodDieClick(now, frequency, intensity * 1.15, pan);
    this.playWoodDieClick(now + 0.012, frequency * 2.2, intensity * 0.5, pan);
  }

  public playDiceRevealSound(tier: DiceRollTier | string) {
    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const now = this.ctx.currentTime;

    switch (tier) {
      case 'critico_historico': {
        const freqs = [523.25, 659.25, 783.99, 1046.5];
        freqs.forEach((f, idx) => {
          if (!this.ctx || !this.sfxGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.05);

          gain.gain.setValueAtTime(0.001, now + idx * 0.05);
          gain.gain.linearRampToValueAtTime(0.24 / freqs.length, now + idx * 0.05 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);

          osc.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(now + idx * 0.05);
          osc.stop(now + 1.85);
        });

        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'triangle';
        bassOsc.frequency.setValueAtTime(130.81, now);
        bassGain.gain.setValueAtTime(0.28, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        bassOsc.connect(bassGain);
        bassGain.connect(this.sfxGain);
        bassOsc.start(now);
        bassOsc.stop(now + 1.25);
        break;
      }

      case 'sucesso_pleno': {
        [523.25, 783.99].forEach((f, idx) => {
          if (!this.ctx || !this.sfxGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + idx * 0.04);
          gain.gain.setValueAtTime(0.18, now + idx * 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
          osc.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(now + idx * 0.04);
          osc.stop(now + 1.15);
        });
        break;
      }

      case 'sucesso_custo': {
        [293.66, 440.0].forEach((f) => {
          if (!this.ctx || !this.sfxGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
          osc.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(now);
          osc.stop(now + 0.9);
        });
        break;
      }

      case 'falha_gancho': {
        [311.13, 392.0].forEach((f) => {
          if (!this.ctx || !this.sfxGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
          osc.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(now);
          osc.stop(now + 0.8);
        });
        break;
      }

      case 'falha_grave': {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(77.78, now);
        osc1.frequency.exponentialRampToValueAtTime(45.0, now + 0.9);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(110.0, now);
        osc2.frequency.exponentialRampToValueAtTime(60.0, now + 0.9);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(180, now);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.0);
        osc2.stop(now + 1.0);
        break;
      }
    }
  }

  public playWaxSeal() {
    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, now);

    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playWaxSealStamp() {
    this.playWaxSeal();
  }

  public playParchment() {
    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const bufferSize = Math.floor(0.25 * this.ctx.sampleRate);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, this.ctx.currentTime);
    filter.Q.setValueAtTime(1.8, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    source.start();
  }

  public playParchmentOpen() {
    this.playParchment();
  }

  public playParchmentRustle() {
    this.playParchment();
  }

  public playSuspenseTone() {
    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gainNode = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(116.54, now + 0.4);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(350, now);

    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.linearRampToValueAtTime(0.22, now + 0.15);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.7);
  }

  public playQuillScratch() {
    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const now = this.ctx.currentTime;
    const sampleRate = this.ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * 0.04);
    const noiseBuf = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = noiseBuf.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3400, now);
    filter.Q.setValueAtTime(4.0, now);

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.25, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.sfxGain);

    noise.start(now);
  }

  // =========================================================================
  // SOUNDBOARD SFX (ONDA #6)
  // =========================================================================

  private lastSoundboardAt = 0;

  public playSoundboardSfx(sfxId: SoundboardSfxId) {
    this.initContext();
    if (!this.ctx || !this.sfxGain || this.isMuted) return;

    const nowMs = Date.now();
    if (nowMs - this.lastSoundboardAt < 180) return;
    this.lastSoundboardAt = nowMs;

    const now = this.ctx.currentTime;
    const sfxOut = this.sfxGain;

    if (sfxId === 'espadas') {
      // Lâminas metálicas chocando (dois ataques inarmônicos + brilho)
      [0, 0.14].forEach((offset, i) => {
        if (!this.ctx) return;
        const freqs = i === 0 ? [1420, 2190, 3580] : [1680, 2610, 4120];
        freqs.forEach((f) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + offset);
          osc.frequency.exponentialRampToValueAtTime(f * 0.88, now + offset + 0.35);
          g.gain.setValueAtTime(0.14, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.38);
          osc.connect(g);
          g.connect(sfxOut);
          osc.start(now + offset);
          osc.stop(now + offset + 0.4);
        });
      });
      return;
    }

    if (sfxId === 'trovao') {
      // Trovão grave com ruído filtrado + estrondo sub-grave
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.6);
      const buf = this.ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.frequency.exponentialRampToValueAtTime(65, now + 1.5);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.02, now);
      g.gain.linearRampToValueAtTime(0.65, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
      src.connect(lp);
      lp.connect(g);
      g.connect(sfxOut);
      src.start(now);
      return;
    }

    if (sfxId === 'tiro_polvora') {
      // Estouro seco de pederneira + eco curto
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.55);
      const buf = this.ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(950, now);
      bp.frequency.exponentialRampToValueAtTime(160, now + 0.45);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.8, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      src.connect(bp);
      bp.connect(g);
      g.connect(sfxOut);
      src.start(now);
      return;
    }

    if (sfxId === 'taverna_brinde') {
      // Canecas/taças brindando (sinos cristalinos)
      [1180, 1760, 2340].forEach((f, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.03);
        g.gain.setValueAtTime(0.18, now + idx * 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g);
        g.connect(sfxOut);
        osc.start(now + idx * 0.03);
        osc.stop(now + 0.7);
      });
      return;
    }

    if (sfxId === 'porta_rangendo') {
      // Dobradiça de madeira rangendo
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.linearRampToValueAtTime(265, now + 0.35);
      osc.frequency.linearRampToValueAtTime(175, now + 0.72);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.Q.setValueAtTime(6, now);
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      osc.connect(bp);
      bp.connect(g);
      g.connect(sfxOut);
      osc.start(now);
      osc.stop(now + 0.8);
      return;
    }

    if (sfxId === 'grilo') {
      // Cri-cri noturno (3 pulsos agudos)
      [0, 0.12, 0.24].forEach((offset) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(4200, now + offset);
        g.gain.setValueAtTime(0.09, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
        osc.connect(g);
        g.connect(sfxOut);
        osc.start(now + offset);
        osc.stop(now + offset + 0.09);
      });
      return;
    }

    // trombeta_real
    [293.66, 440, 587.33].forEach((f, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.15;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + (idx === 2 ? 0.55 : 0.18));
      osc.connect(lp);
      lp.connect(g);
      g.connect(sfxOut);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  // =========================================================================
  // AUXILIARES
  // =========================================================================

  private connectWithPan(source: AudioNode, destination: AudioNode, pan: number) {
    if (!this.ctx) return;
    try {
      if ((this.ctx as any).createStereoPanner) {
        const panner = (this.ctx as any).createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        source.connect(panner);
        panner.connect(destination);
        return;
      }
    } catch (e) {
      // Fallback para conexão mono direta
    }
    source.connect(destination);
  }
}

// Singleton para toda a aplicação
let atmosphereEngineInstance: WebAudioAtmosphereEngine | null = null;

export function getAtmosphereEngine(): WebAudioAtmosphereEngine {
  if (!atmosphereEngineInstance) {
    atmosphereEngineInstance = new WebAudioAtmosphereEngine();
  }
  return atmosphereEngineInstance;
}
