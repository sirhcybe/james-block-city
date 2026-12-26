#!/usr/bin/env node
/**
 * Offline voice generator for James's Block City (spec 014, ADR-016).
 * Calls Google Cloud Text-to-Speech (Chirp 3: HD by default, or Neural2) once at authoring time,
 * writes compressed mono MP3s to public/voice/<id>.mp3, and maintains public/voice/manifest.json
 * with SHA-256 hashes so re-runs only synthesize changed or missing lines.
 *
 * Usage:
 *   node scripts/generate-voice.mjs --dry-run
 *   GOOGLE_TTS_API_KEY=... node scripts/generate-voice.mjs
 *   GOOGLE_TTS_API_KEY=... node scripts/generate-voice.mjs --only welcome,badge --force
 *   GOOGLE_TTS_API_KEY=... node scripts/generate-voice.mjs --family neural2 --limit 5
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VOICE_JSON = join(ROOT, 'src/content/voice.json');
const CAST_JSON = join(ROOT, 'src/content/voiceCast.json');
const OUT_DIR = join(ROOT, 'public/voice');
const MANIFEST_PATH = join(OUT_DIR, 'manifest.json');
const TTS_ENDPOINT = 'https://texttospeech.googleapis.com/v1/text:synthesize';

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    force: false,
    family: 'chirp3',
    only: null,
    limit: Infinity,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--force') opts.force = true;
    else if (a === '--family') opts.family = argv[++i] ?? 'chirp3';
    else if (a === '--only') opts.only = new Set((argv[++i] ?? '').split(',').filter(Boolean));
    else if (a === '--limit') opts.limit = Number(argv[++i] ?? '0');
    else throw new Error(`Unknown flag: ${a}`);
  }
  if (opts.family !== 'chirp3' && opts.family !== 'neural2') {
    throw new Error(`--family must be "chirp3" or "neural2", got "${opts.family}"`);
  }
  if (!Number.isFinite(opts.limit) && opts.limit !== Infinity) {
    throw new Error('--limit must be a positive number');
  }
  return opts;
}

function hasFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function hashLine(text, voiceName, speakingRate, family) {
  return createHash('sha256')
    .update(JSON.stringify({ text, voiceName, speakingRate, family }))
    .digest('hex')
    .slice(0, 16);
}

function normalizeWithFfmpeg(mp3Bytes, id) {
  const tmpIn = join(tmpdir(), `jbc-${id}-in.mp3`);
  const tmpOut = join(tmpdir(), `jbc-${id}-out.mp3`);
  try {
    writeFileSync(tmpIn, mp3Bytes);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        tmpIn,
        '-af',
        'silenceremove=start_periods=1:start_threshold=-48dB:stop_periods=-1:stop_threshold=-48dB:stop_duration=0.18,loudnorm=I=-16:TP=-1.5:LRA=11',
        '-ac',
        '1',
        '-ar',
        '24000',
        '-b:a',
        '48k',
        tmpOut,
      ],
      { stdio: 'ignore' },
    );
    return readFileSync(tmpOut);
  } finally {
    for (const p of [tmpIn, tmpOut]) {
      try {
        if (existsSync(p)) unlinkSync(p);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

async function synthesize(apiKey, text, voiceName, speakingRate) {
  // Note: Chirp 3: HD ignores/rejects `pitch`, so we intentionally omit it and rely on voice choice + speakingRate.
  const body = {
    input: { text },
    voice: { languageCode: 'en-US', name: voiceName },
    audioConfig: {
      audioEncoding: 'MP3',
      sampleRateHertz: 24000,
      speakingRate,
    },
  };
  const res = await fetch(`${TTS_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google TTS HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }
  const data = await res.json();
  if (!data.audioContent) throw new Error('Google TTS response missing audioContent');
  return Buffer.from(data.audioContent, 'base64');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const lines = JSON.parse(readFileSync(VOICE_JSON, 'utf8'));
  const cast = JSON.parse(readFileSync(CAST_JSON, 'utf8'));

  const missingCast = Object.keys(lines).filter((id) => !cast.lines[id]);
  if (missingCast.length > 0) {
    throw new Error(
      `voiceCast.json is missing ${missingCast.length} line(s): ${missingCast.join(', ')}`,
    );
  }
  const extraCast = Object.keys(cast.lines).filter((id) => !lines[id]);
  if (extraCast.length > 0) {
    throw new Error(`voiceCast.json has unknown line id(s): ${extraCast.join(', ')}`);
  }
  for (const [id, role] of Object.entries(cast.lines)) {
    if (!cast.roles[role]) throw new Error(`Unknown role "${role}" for line "${id}"`);
  }

  let prev = { version: 1, family: opts.family, lines: {} };
  if (existsSync(MANIFEST_PATH)) {
    prev = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  }

  const ids = Object.keys(lines).filter((id) => !opts.only || opts.only.has(id));
  const todo = [];
  for (const id of ids) {
    const role = cast.lines[id];
    const spec = cast.roles[role];
    const voiceName = spec[opts.family];
    const speakingRate = spec.speakingRate ?? 1;
    const hash = hashLine(lines[id], voiceName, speakingRate, opts.family);
    const file = `${id}.mp3`;
    const diskOk = existsSync(join(OUT_DIR, file));
    const same = prev.lines?.[id]?.hash === hash && diskOk;
    if (opts.force || !same) {
      todo.push({ id, text: lines[id], role, voiceName, speakingRate, hash, file });
    }
  }

  const batch = todo.slice(0, opts.limit);
  const chars = batch.reduce((s, item) => s + item.text.length, 0);
  const estUsd = opts.family === 'chirp3' ? (chars / 1_000_000) * 30 : (chars / 1_000_000) * 16;
  console.log(
    `Voice lines: ${Object.keys(lines).length} total | ${todo.length} need synth | ${batch.length} selected (${chars} chars, ~$${estUsd.toFixed(3)} list price, family=${opts.family})`,
  );

  if (opts.dryRun) {
    const roleCounts = {};
    for (const id of ids) {
      const r = cast.lines[id];
      roleCounts[r] = (roleCounts[r] ?? 0) + 1;
    }
    console.log('Role distribution:', roleCounts);
    console.log('ffmpeg available:', hasFfmpeg());
    return;
  }

  const apiKey = process.env.GOOGLE_TTS_API_KEY;
  if (!apiKey) {
    throw new Error('Set GOOGLE_TTS_API_KEY in the environment (or pass --dry-run).');
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const useFfmpeg = hasFfmpeg();
  const nextManifest = {
    version: 1,
    family: opts.family,
    lines: { ...(prev.lines ?? {}) },
  };

  let totalBytes = 0;
  for (let i = 0; i < batch.length; i++) {
    const item = batch[i];
    const raw = await synthesize(apiKey, item.text, item.voiceName, item.speakingRate);
    const out = useFfmpeg ? normalizeWithFfmpeg(raw, item.id) : raw;
    writeFileSync(join(OUT_DIR, item.file), out);
    totalBytes += out.length;
    nextManifest.lines[item.id] = {
      file: item.file,
      hash: item.hash,
      bytes: out.length,
      role: item.role,
    };
    writeFileSync(MANIFEST_PATH, JSON.stringify(nextManifest, null, 2) + '\n');
    console.log(
      `[${i + 1}/${batch.length}] ${item.file} (${item.role}, ${(out.length / 1024).toFixed(1)} KB)`,
    );
  }

  console.log(
    `Done. Synthesized ${batch.length} clip(s), ${(totalBytes / 1024).toFixed(1)} KB${useFfmpeg ? ' (ffmpeg normalized)' : ' (raw Google MP3)'}.`,
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
