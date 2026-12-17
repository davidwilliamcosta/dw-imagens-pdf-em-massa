// Worker de módulo: recebe PCM (Float32 por canal) e devolve um MP3 (LAME via lamejs).
// Roda fora da thread principal pra não travar a página em áudios longos.
import { Mp3Encoder } from './lamejs.js?v=1c5f944911';

const BLOCK = 1152; // amostras por quadro MP3

function toInt16(f32) {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

self.onmessage = (e) => {
  const { id, channels, sampleRate, kbps } = e.data;
  try {
    const left = toInt16(channels[0]);
    const right = channels.length > 1 ? toInt16(channels[1]) : null;
    const enc = new Mp3Encoder(right ? 2 : 1, sampleRate, kbps);
    const parts = [];
    const total = left.length;
    let lastReport = 0;
    for (let i = 0; i < total; i += BLOCK) {
      const l = left.subarray(i, i + BLOCK);
      const buf = right ? enc.encodeBuffer(l, right.subarray(i, i + BLOCK)) : enc.encodeBuffer(l);
      if (buf.length) parts.push(new Uint8Array(buf));
      const pct = Math.floor((i / total) * 100);
      if (pct - lastReport >= 5) {
        lastReport = pct;
        self.postMessage({ id, progress: pct });
      }
    }
    const end = enc.flush();
    if (end.length) parts.push(new Uint8Array(end));
    const blob = new Blob(parts, { type: 'audio/mpeg' });
    self.postMessage({ id, ok: true, blob });
  } catch (err) {
    self.postMessage({ id, ok: false, error: (err && err.message) || String(err) });
  }
};
