// Worker de módulo: transcrição local com Whisper (transformers.js + ONNX Runtime Web).
// O modelo baixa do Hugging Face na 1ª vez e fica no cache do navegador (Cache
// Storage); depois disso a transcrição funciona sem baixar de novo. O áudio em
// si nunca sai da máquina: só o modelo vem da rede.
import {
  pipeline,
  env,
  WhisperTextStreamer,
} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODELS = {
  rapido: 'onnx-community/whisper-base',
  preciso: 'onnx-community/whisper-small',
};

const CHUNK_S = 30;
const STRIDE_S = 5;

let current = null; // { key, device, pipe }

async function pickDevice() {
  try {
    if (self.navigator && navigator.gpu) {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) return { device: 'webgpu', f16: adapter.features.has('shader-f16') };
    }
  } catch (e) { /* sem WebGPU: cai pro WASM */ }
  return { device: 'wasm', f16: false };
}

function dtypeFor(key, gpu) {
  if (gpu.device !== 'webgpu') return 'q8';
  // WebGPU: encoder em ponto flutuante (quantizar o encoder piora bastante a
  // precisão) e decoder em q4, como nos exemplos oficiais do transformers.js.
  if (key === 'preciso') {
    return { encoder_model: gpu.f16 ? 'fp16' : 'fp32', decoder_model_merged: 'q4' };
  }
  // base: decoder q8 (54 MB em vez de 124 MB) — é a opção "Leve".
  return { encoder_model: 'fp32', decoder_model_merged: 'q8' };
}

async function load(key, post) {
  if (current && current.key === key) return current;
  if (current) {
    try { await current.pipe.dispose(); } catch (e) { /* ignore */ }
    current = null;
  }
  const gpu = await pickDevice();
  const files = new Map(); // arquivo -> { loaded, total }
  const report = () => {
    let loaded = 0;
    let total = 0;
    files.forEach((f) => { loaded += f.loaded; total += f.total; });
    post({ stage: 'download', loaded, total });
  };
  const progress_callback = (p) => {
    if (p.status === 'progress' && p.file) {
      files.set(p.file, { loaded: p.loaded || 0, total: p.total || 0 });
      report();
    } else if (p.status === 'done' && p.file && files.has(p.file)) {
      const f = files.get(p.file);
      f.loaded = f.total;
      report();
    }
  };
  post({ stage: 'loading', device: gpu.device });
  let pipe;
  try {
    pipe = await pipeline('automatic-speech-recognition', MODELS[key], {
      device: gpu.device,
      dtype: dtypeFor(key, gpu),
      progress_callback,
    });
  } catch (err) {
    if (gpu.device !== 'webgpu') throw err;
    // Alguns drivers anunciam WebGPU mas falham ao criar a sessão: tenta no WASM.
    console.warn('[whisper] WebGPU falhou, usando WASM', err);
    gpu.device = 'wasm';
    post({ stage: 'loading', device: 'wasm' });
    pipe = await pipeline('automatic-speech-recognition', MODELS[key], {
      device: 'wasm',
      dtype: 'q8',
      progress_callback,
    });
  }
  current = { key, device: gpu.device, pipe };
  post({ stage: 'ready', device: gpu.device });
  return current;
}

// O Whisper às vezes entra em loop no fim de um bloco ("que ter que ter que
// ter…"). Qualquer sequência de 1 a 8 palavras repetida 3+ vezes seguidas vira
// uma só ocorrência — fala real quase nunca repete assim.
function collapseLoops(text) {
  const w = String(text).split(/\s+/).filter(Boolean);
  const norm = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  for (let n = 1; n <= 8; n++) {
    for (let i = 0; i + n * 3 <= w.length; i++) {
      let reps = 1;
      while (i + (reps + 1) * n <= w.length) {
        let same = true;
        for (let k = 0; k < n; k++) {
          if (norm(w[i + k]) !== norm(w[i + reps * n + k])) { same = false; break; }
        }
        if (!same) break;
        reps++;
      }
      if (reps >= 3) w.splice(i + n, (reps - 1) * n);
    }
  }
  return w.join(' ');
}

function windowsFor(seconds) {
  if (seconds <= CHUNK_S) return 1;
  const jump = CHUNK_S - 2 * STRIDE_S;
  let n = 1;
  for (let off = 0; off + CHUNK_S < seconds; off += jump) n++;
  return n;
}

self.onmessage = async (e) => {
  const { id, audio, language, model } = e.data;
  const post = (msg) => self.postMessage(Object.assign({ id }, msg));
  try {
    const { pipe, device } = await load(model, post);
    const seconds = audio.length / 16000;
    const totalWindows = windowsFor(seconds);
    let doneWindows = 0;
    let partial = '';
    const streamer = new WhisperTextStreamer(pipe.tokenizer, {
      skip_prompt: true,
      callback_function: (text) => {
        partial += text;
        post({ stage: 'partial', text: partial, done: doneWindows, total: totalWindows });
      },
      on_finalize: () => {
        doneWindows++;
        partial += ' ';
        post({ stage: 'partial', text: partial, done: doneWindows, total: totalWindows });
      },
    });
    const out = await pipe(audio, {
      language: language || null,
      task: 'transcribe',
      chunk_length_s: CHUNK_S,
      stride_length_s: STRIDE_S,
      return_timestamps: true,
      streamer,
    });
    const chunks = (out.chunks || []).map((c) => ({ timestamp: c.timestamp, text: collapseLoops(c.text || '') }));
    post({ ok: true, text: collapseLoops((out.text || '').trim()), chunks, device });
  } catch (err) {
    post({ ok: false, error: (err && err.message) || String(err) });
  }
};
