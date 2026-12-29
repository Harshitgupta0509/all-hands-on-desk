// All sound is synthesised, so there is nothing to download.
let ac, out, hiss, muted = localStorage.aod_mute === '1', music = null;
export const isMuted = () => muted;
export const setMuted = (m) => { muted = m; localStorage.aod_mute = m ? '1' : '0'; if (out) out.gain.setTargetAtTime(m ? 0 : 0.7, ac.currentTime, 0.02); };
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.7; out.connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.5; hiss = ac.createGain(); hiss.gain.value = 0; s.connect(f).connect(hiss).connect(out); s.start();
}
let noise;
export const spray = (n) => hiss?.gain.setTargetAtTime(n ? 0.1 + 0.05 * n : 0, ac.currentTime, n ? 0.015 : 0.05);
function tone(f, t = 0, len = 0.2, vol = 0.3, type = 'sine', to = f) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + len); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, s + len); o.connect(g).connect(out); o.start(s); o.stop(s + len + 0.02); }
function knock(t = 0, len = 0.1, vol = 0.3, freq = 900) { if (!ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime + t; s.buffer = noise; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(0.0006, n + len); s.connect(f).connect(g).connect(out); s.start(n, Math.random()); s.stop(n + len); }
export const sfx = {
  bump: (p) => { knock(0, 0.16, 0.25 + 0.5 * p, 500); tone(120, 0, 0.16, 0.3 * p + 0.1, 'sine', 55); }, tick: () => tone(660, 0, 0.12, 0.22, 'triangle'), go: () => { tone(988, 0, 0.5, 0.3, 'triangle'); tone(1318, 0.05, 0.6, 0.2, 'triangle'); },
  boss: () => { [0, 0.24, 0.48].forEach((t, i) => tone([220, 208, 165][i], t, i === 2 ? 0.7 : 0.2, 0.24, 'sawtooth')); }, caught: () => { tone(300, 0, 0.5, 0.26, 'square', 90); }, bell: () => { tone(1760, 0, 0.7, 0.24); tone(2637, 0, 0.5, 0.1); }, stamp: () => knock(0, 0.12, 0.7, 320),
  splash: () => knock(0, 0.35, 0.35, 1500), gust: () => knock(0, 1.4, 0.35, 700), dark: () => tone(400, 0, 0.6, 0.18, 'sawtooth', 40), win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.35, 0.22, 'triangle')), empty: () => { tone(180, 0, 0.1, 0.14, 'square'); tone(140, 0.1, 0.12, 0.14, 'square'); },
};
// A keherwa tabla loop for the big screen only. Ten phones playing music out of step is not fun.
export function tabla(on) {
  if (!on) { clearInterval(music); music = null; return; } if (music || !ac) return;
  const na = (t) => { tone(420, t, 0.16, 0.13); knock(t, 0.03, 0.12, 5000); }, ge = (t) => tone(95, t, 0.32, 0.36, 'sine', 70), beat = [(t) => { na(t); ge(t); }, ge, na, (t) => tone(500, t, 0.09, 0.09), na, (t) => knock(t, 0.05, 0.12, 2500), (t) => { na(t); ge(t); }, na]; let next = ac.currentTime + 0.1, i = 0;
  const scale = [294, 330, 370, 440, 494, 587]; music = setInterval(() => { while (next < ac.currentTime + 0.3) { const t = next - ac.currentTime; beat[i % 8](t); if (i % 2 === 0 && Math.random() < 0.55) tone(scale[Math.floor(Math.random() * 6)], t, 0.4, 0.05, 'triangle'); next += 0.18; i++; } }, 80);
}
