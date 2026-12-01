/**
 * Generador de Paisajes Sonoros Horus (Web Audio API)
 * Síntesis nativa y ligera en tiempo real de:
 * - Ruido Rosa (Pink Noise): Favorece ondas delta y sueño profundo
 * - Frecuencia Theta/Delta 432Hz: Frecuencia de coherencia y relajación parasimpática
 * - Lluvia Serena Nocturna: Ruido blanco filtrado con modulación suave
 */

class HorusAudioPlayer {
  private audioCtx: AudioContext | null = null;
  private currentSource: AudioNode | null = null;
  private gainNode: GainNode | null = null;
  private timerId: number | null = null;
  private currentType: 'pink' | 'binaural_432' | 'rain' | null = null;

  private initContext() {
    if (!this.audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        this.audioCtx = new AudioCtxClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  public isPlaying(): boolean {
    return this.currentSource !== null;
  }

  public getCurrentType(): 'pink' | 'binaural_432' | 'rain' | null {
    return this.currentType;
  }

  public stop() {
    if (this.timerId) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.currentSource) {
      try {
        (this.currentSource as any).stop?.();
        this.currentSource.disconnect();
      } catch (e) {
        // Ignorar si ya estaba desconectado
      }
      this.currentSource = null;
    }
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
    this.currentType = null;
  }

  public play(type: 'pink' | 'binaural_432' | 'rain', volume: number = 0.5, timerMinutes: number = 30) {
    this.stop();
    this.initContext();
    if (!this.audioCtx) return;

    this.currentType = type;
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.setValueAtTime(volume * 0.35, this.audioCtx.currentTime);
    this.gainNode.connect(this.audioCtx.destination);

    if (type === 'pink') {
      this.playPinkNoise();
    } else if (type === 'binaural_432') {
      this.play432HzHarmonic();
    } else if (type === 'rain') {
      this.playGentleRain();
    }

    if (timerMinutes > 0) {
      this.timerId = window.setTimeout(() => {
        this.stop();
      }, timerMinutes * 60 * 1000);
    }
  }

  public setVolume(volume: number) {
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.setValueAtTime(volume * 0.35, this.audioCtx.currentTime);
    }
  }

  /**
   * Genera Ruido Rosa mediante el algoritmo de Paul Kellet
   */
  private playPinkNoise() {
    if (!this.audioCtx || !this.gainNode) return;
    const bufferSize = this.audioCtx.sampleRate * 2;
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    const noiseSource = this.audioCtx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;

    // Filtro pasa bajos suave a 500Hz para calidez nocturna
    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, this.audioCtx.currentTime);

    noiseSource.connect(filter);
    filter.connect(this.gainNode);
    noiseSource.start();
    this.currentSource = noiseSource;
  }

  /**
   * Genera Tono 432 Hz con modulación lenta de 4Hz (onda delta de sueño profundo)
   */
  private play432HzHarmonic() {
    if (!this.audioCtx || !this.gainNode) return;

    const osc = this.audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(432, this.audioCtx.currentTime);

    // Oscilador LFO para crear latido suave de onda delta a 4 Hz
    const lfo = this.audioCtx.createOscillator();
    lfo.frequency.setValueAtTime(4, this.audioCtx.currentTime);
    const lfoGain = this.audioCtx.createGain();
    lfoGain.gain.setValueAtTime(3.5, this.audioCtx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    osc.connect(this.gainNode);
    lfo.start();
    osc.start();
    this.currentSource = osc;
  }

  /**
   * Genera sonido sintetizado de lluvia serena
   */
  private playGentleRain() {
    if (!this.audioCtx || !this.gainNode) return;
    const bufferSize = this.audioCtx.sampleRate * 2;
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = data[i];
      data[i] *= 3.5;
    }

    const rainSource = this.audioCtx.createBufferSource();
    rainSource.buffer = buffer;
    rainSource.loop = true;

    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1000, this.audioCtx.currentTime);
    filter.Q.setValueAtTime(0.8, this.audioCtx.currentTime);

    rainSource.connect(filter);
    filter.connect(this.gainNode);
    rainSource.start();
    this.currentSource = rainSource;
  }

  /**
   * Produce un pitido suave y relajante para la respiración guiada (432Hz)
   */
  public playBreathChime(freq: number = 432) {
    try {
      this.initContext();
      if (!this.audioCtx) return;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
      gain.gain.setValueAtTime(0.08, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 1.2);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 1.2);
    } catch (e) {
      // Ignorar si el usuario no ha interactuado aún
    }
  }
}

export const horusAudio = new HorusAudioPlayer();
