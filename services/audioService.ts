
// Procedural Audio Service using Web Audio API
// Generates Dynamic Techno/Synthwave music based on game speed

let audioCtx: AudioContext | null = null;
let isMuted = false;
let currentBPM = 110;
let isPlaying = false;
let nextNoteTime = 0.0;
let noteIndex = 0; // 0-15 (16th notes)
let timerID: number | null = null;
const lookahead = 25.0; // How frequently to call scheduling function (in milliseconds)
const scheduleAheadTime = 0.1; // How far ahead to schedule audio (sec)

// Scales: C Minor Pentatonic
const BASS_FREQS = [65.41, 77.78, 87.31, 98.00, 116.54]; // C2, Eb2, F2, G2, Bb2

export const initAudio = async () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  // Always try to resume if suspended (browser autoplay policy)
  if (audioCtx.state === 'suspended') {
    try {
      await audioCtx.resume();
    } catch (e) {
      console.warn("Audio resume failed", e);
    }
  }
  return audioCtx;
};

export const setMute = (mute: boolean) => {
  isMuted = mute;
  if(audioCtx) {
    if(mute) audioCtx.suspend();
    else audioCtx.resume();
  }
};

export const updateMusicSpeed = (speedRatio: number) => {
  // Map speed ratio (1.0 - 2.0) to BPM (110 - 170)
  const targetBPM = 110 + ((speedRatio - 1.0) * 60);
  currentBPM = Math.min(180, Math.max(110, targetBPM));
};

// --- SYNTHESIZERS ---

const playKick = (time: number) => {
  if (!audioCtx || isMuted) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
  
  gain.gain.setValueAtTime(0.8, time);
  gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);

  osc.start(time);
  osc.stop(time + 0.5);
};

const playHiHat = (time: number, open: boolean) => {
  if (!audioCtx || isMuted) return;
  // White noise buffer
  const bufferSize = audioCtx.sampleRate * 0.1;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  
  // Filter (Highpass)
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 7000;

  const gain = audioCtx.createGain();
  
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  const duration = open ? 0.1 : 0.03;
  
  gain.gain.setValueAtTime(0.3, time);
  gain.gain.exponentialRampToValueAtTime(0.01, time + duration);

  noise.start(time);
};

const playBass = (time: number, index: number) => {
  if (!audioCtx || isMuted) return;
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  osc.type = 'sawtooth';
  
  let freq = BASS_FREQS[0]; 
  if (index % 8 === 0) freq = BASS_FREQS[0]; 
  else if (index % 4 === 2) freq = BASS_FREQS[3]; 
  else if (index % 8 === 7) freq = BASS_FREQS[4]; 

  osc.frequency.value = freq;

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(200, time);
  filter.frequency.linearRampToValueAtTime(2000, time + 0.05);
  filter.frequency.exponentialRampToValueAtTime(200, time + 0.2);

  gain.gain.setValueAtTime(0.4, time);
  gain.gain.exponentialRampToValueAtTime(0.01, time + 0.3);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(time);
  osc.stop(time + 0.3);
};

// --- SCHEDULER ---

const scheduleNote = (beatNumber: number, time: number) => {
  if (beatNumber % 4 === 0) playKick(time);
  if (beatNumber % 2 !== 0) playHiHat(time, false);
  if (beatNumber % 8 === 2 || beatNumber % 8 === 6) playHiHat(time, true);
  if (beatNumber % 2 === 0) playBass(time, beatNumber);
};

const scheduler = () => {
  if (!audioCtx) return;
  while (nextNoteTime < audioCtx.currentTime + scheduleAheadTime) {
    scheduleNote(noteIndex, nextNoteTime);
    
    const secondsPerBeat = 60.0 / currentBPM;
    const secondsPer16th = secondsPerBeat / 4;
    nextNoteTime += secondsPer16th;

    noteIndex++;
    if (noteIndex === 16) noteIndex = 0;
  }
  
  if (isPlaying) {
    timerID = window.setTimeout(scheduler, lookahead);
  }
};

export const startMusic = () => {
  if (isPlaying) return;
  
  // Auto-init if not exists
  if (!audioCtx) {
     initAudio().then(() => {
        if (!audioCtx) return;
        beginPlayback();
     });
     return;
  }
  
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  
  beginPlayback();
};

const beginPlayback = () => {
  if (!audioCtx) return;
  isPlaying = true;
  noteIndex = 0;
  nextNoteTime = audioCtx.currentTime + 0.1;
  scheduler();
}

export const stopMusic = () => {
  isPlaying = false;
  if (timerID) window.clearTimeout(timerID);
};

export const playSound = (type: 'JUMP' | 'DUCK' | 'GAMEOVER' | 'POWERUP' | 'EXPLOSION') => {
  if (!audioCtx || isMuted) return;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  const now = audioCtx.currentTime;

  switch (type) {
    case 'JUMP':
      osc.type = 'square';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.linearRampToValueAtTime(600, now + 0.1);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
      break;
    
    case 'DUCK':
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.linearRampToValueAtTime(100, now + 0.15);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
      break;

    case 'POWERUP':
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
      break;

    case 'EXPLOSION':
      const bufferSize = audioCtx.sampleRate * 0.4;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      const noiseGain = audioCtx.createGain();
      noise.connect(noiseGain);
      noiseGain.connect(audioCtx.destination);
      noiseGain.gain.setValueAtTime(0.3, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      noise.start(now);
      break;

    case 'GAMEOVER':
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(100, now);
      osc.frequency.exponentialRampToValueAtTime(20, now + 0.8);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.8);
      osc.start(now);
      osc.stop(now + 0.8);
      break;
  }
};
