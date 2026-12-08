import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const AUDIO_MASTER_EXTENSIONS = new Set(['.wav', '.flac', '.mp3', '.aac', '.m4a']);
export const PREFERRED_MASTER_EXTENSIONS = new Set(['.wav', '.flac']);

export function isAudioCategory(slug: string): boolean {
  return slug === 'music' || slug === 'audio';
}

export function isAudioFilename(filename: string): boolean {
  const ext = path.extname(filename).toLowerCase();
  return AUDIO_MASTER_EXTENSIONS.has(ext);
}

export function probeAudioDurationSeconds(filePath: string): number | null {
  try {
    const output = execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { encoding: 'utf8', timeout: 10000 }
    ).trim();
    const parsed = Number.parseFloat(output);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  } catch {
    return null;
  }
}

export function convertWavToFlac(wavPath: string, flacPath: string): boolean {
  try {
    execFileSync('ffmpeg', ['-y', '-i', wavPath, '-c:a', 'flac', '-compression_level', '5', flacPath], {
      stdio: 'ignore',
      timeout: 30000,
    });
    return fs.existsSync(flacPath);
  } catch {
    return false;
  }
}

export function generate30SecStreamingPreviews(
  masterPath: string,
  previewDir: string,
  baseKey: string
): { mp3Url: string; aacUrl: string; durationSeconds: number | null } {
  fs.mkdirSync(previewDir, { recursive: true });
  const safeKey = baseKey.replace(/[^a-zA-Z0-9_-]/g, '-');
  const mp3Filename = `preview-${safeKey}-30s.mp3`;
  const aacFilename = `preview-${safeKey}-30s.m4a`;
  const mp3Dest = path.join(previewDir, mp3Filename);
  const aacDest = path.join(previewDir, aacFilename);

  const durationSeconds = probeAudioDurationSeconds(masterPath);
  const previewLen = durationSeconds ? Math.min(30, durationSeconds) : 30;
  const fadeOutStart = Math.max(0, previewLen - 1.5).toFixed(2);
  const fadeFilter = `afade=t=in:st=0:d=0.35,afade=t=out:st=${fadeOutStart}:d=1.5`;

  if (!fs.existsSync(mp3Dest)) {
    try {
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i',
          masterPath,
          '-vn',
          '-t',
          '30',
          '-af',
          fadeFilter,
          '-c:a',
          'libmp3lame',
          '-b:a',
          '128k',
          '-ar',
          '44100',
          mp3Dest,
        ],
        { stdio: 'ignore', timeout: 30000 }
      );
    } catch {
      // ignore if ffmpeg fails on malformed test input
    }
  }

  if (!fs.existsSync(aacDest)) {
    try {
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i',
          masterPath,
          '-vn',
          '-t',
          '30',
          '-af',
          fadeFilter,
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-movflags',
          '+faststart',
          aacDest,
        ],
        { stdio: 'ignore', timeout: 30000 }
      );
    } catch {
      // ignore if ffmpeg fails on malformed test input
    }
  }

  return {
    mp3Url: fs.existsSync(mp3Dest) ? `/storage/previews/${mp3Filename}` : '',
    aacUrl: fs.existsSync(aacDest) ? `/storage/previews/${aacFilename}` : '',
    durationSeconds,
  };
}

export function getOrTranscodeMp3320(masterPath: string): string | null {
  if (!fs.existsSync(masterPath)) return null;
  const ext = path.extname(masterPath).toLowerCase();
  const dir = path.dirname(masterPath);
  const base = path.basename(masterPath, ext);
  const mp3Dest = path.join(dir, `${base}-320kbps.mp3`);

  if (fs.existsSync(mp3Dest)) {
    return mp3Dest;
  }

  try {
    execFileSync(
      'ffmpeg',
      ['-y', '-i', masterPath, '-vn', '-c:a', 'libmp3lame', '-b:a', '320k', '-ar', '44100', mp3Dest],
      { stdio: 'ignore', timeout: 60000 }
    );
    return fs.existsSync(mp3Dest) ? mp3Dest : null;
  } catch {
    return ext === '.mp3' ? masterPath : null;
  }
}
