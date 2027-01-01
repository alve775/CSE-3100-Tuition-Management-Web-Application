// All effects are generated locally. No audio files, tracking, or autoplay on arrival.
const key = "library-sound";
export const soundEnabled = () => localStorage.getItem(key) === "on";
let audio;
let output;

export function setSound(enabled) {
  localStorage.setItem(key, enabled ? "on" : "off");
  if (output) output.gain.value = enabled ? 1 : 0;
  if (enabled) playSound("page");
}

// Filtered noise gives a short rustle for paper, a longer one for cloth,
// and a low scrape followed by a wooden tap for a drawer.
export function playSound(kind) {
  if (!soundEnabled() || !window.AudioContext) return;
  try {
    if (!audio) {
      audio = new AudioContext();
      output = audio.createGain();
      output.connect(audio.destination);
    }
    if (audio.state === "suspended") audio.resume().catch(() => {});
    const [seconds, frequency, volume] = {
      page: [0.37, 2200, 0.055],
      drawer: [0.44, 490, 0.12],
      curtain: [1.6, 940, 0.065],
    }[kind];
    const now = audio.currentTime;
    const source = audio.createBufferSource();
    source.buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
    const samples = source.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const tone = audio.createBiquadFilter();
    tone.type = "bandpass";
    tone.frequency.setValueAtTime(frequency * 0.55, now);
    tone.frequency.linearRampToValueAtTime(frequency, now + seconds * 0.42);
    tone.frequency.linearRampToValueAtTime(frequency * 0.4, now + seconds);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + seconds * 0.35);
    gain.gain.linearRampToValueAtTime(0, now + seconds);
    source.connect(tone).connect(gain).connect(output);
    source.start();
    if (kind === "drawer") {
      const tap = audio.createOscillator();
      const decay = audio.createGain();
      tap.frequency.value = 155;
      decay.gain.setValueAtTime(0.055, now + seconds);
      decay.gain.exponentialRampToValueAtTime(0.0001, now + seconds + 0.12);
      tap.connect(decay).connect(output);
      tap.start(now + seconds);
      tap.stop(now + seconds + 0.12);
    }
  } catch {
    // The browser can block audio. Navigation still works.
  }
}
