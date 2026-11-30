export function playViolationAlarm(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [880, 659.25, 880]; // A5, E5, A5
    const times = [0, 0.15, 0.3];
    const durations = [0.12, 0.12, 0.25];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + times[idx]);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + times[idx]);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + times[idx] + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + times[idx] + durations[idx]);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + times[idx]);
      osc.stop(ctx.currentTime + times[idx] + durations[idx] + 0.02);
    });
  } catch {
    // Ignore audio context restrictions if browser blocks autoplay
  }
}
