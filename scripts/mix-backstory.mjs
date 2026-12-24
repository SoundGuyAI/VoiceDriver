import { execFileSync } from 'node:child_process';
import { existsSync, renameSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

// Build output only: keep the original Wall Tones MP3 assets unchanged.
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', ...args]);
const seconds = path => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], { encoding: 'utf8' }).trim());
for (const cast of ['female', 'male']) {
  for (let i = 1; i <= 35; i++) {
    const clip = `audio/story/background/${cast}/r${String(i).padStart(2, '0')}.mp3`;
    const source = resolve('public', clip);
    const output = resolve('dist', clip);
    if (!existsSync(output)) throw Error(`Build first: ${output} is missing`);
    const duration = seconds(source);
    if (!Number.isFinite(duration) || duration < 1 || duration > 30) throw Error(`Unexpected duration: ${clip}`);
    const fade = (duration - 0.32).toFixed(5);
    const temporary = `${output}.tmp.mp3`;
    try {
      // Wall Tones' documented pink-noise texture; no change to voice EQ or delivery.
      // Slight headroom on the existing voice allows the bed without clipping.
      ffmpeg('-i', source, '-f', 'lavfi', '-i', `anoisesrc=color=pink:d=${duration}:a=0.32:r=44100:seed=${23+i}`,
        '-filter_complex', `[0:a]aformat=sample_rates=44100:channel_layouts=mono,volume=-0.35dB[voice];[1:a]highpass=f=450,lowpass=f=3600,tremolo=f=6:d=0.25,volume=0.72,afade=t=in:st=0:d=0.12,afade=t=out:st=${fade}:d=0.24[bed];[voice][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.83:level=false:latency=true`,
        '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', temporary);
      const rendered = seconds(temporary);
      if (!Number.isFinite(rendered) || Math.abs(rendered - duration) > 0.06) throw Error(`Rendered timing changed: ${clip}`);
      renameSync(temporary, output);
    } finally {
      rmSync(temporary, { force: true });
    }
  }
}
console.log('Mixed radio bed into all 70 backstory playback files.');
