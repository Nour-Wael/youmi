// 100% original, calming notification sounds synthesized via Web Audio API.
// Zero copyrighted assets, zero external fetches, ~1.1–1.7 seconds each.
// Note: In-app previews and active foreground reminders respect volume & system silent/DND.
// Closed-app background Web Push on Android Chrome & iOS Home Screen PWA (16.4+) uses the
// operating system's standard notification sound because browsers do not run JS audio in background pushes.

export type NotificationSoundId = 'soft-chime' | 'gentle-bell' | 'sparkle-drop' | 'morning-dew';

export interface NotificationSoundOption {
  id: NotificationSoundId;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  durationSec: number;
}

export const NOTIFICATION_SOUND_OPTIONS: NotificationSoundOption[] = [
  {
    id: 'soft-chime',
    nameEn: 'Soft Chime',
    nameAr: 'رنين ناعم',
    descriptionEn: 'Warm pastel celesta triad (1.4s)',
    descriptionAr: 'نغمة دافئة وهادئة (1.4 ثانية)',
    durationSec: 1.4,
  },
  {
    id: 'gentle-bell',
    nameEn: 'Gentle Bell',
    nameAr: 'جرس هادئ',
    descriptionEn: 'Airy soothing bell with soft shimmer (1.6s)',
    descriptionAr: 'جرس رقيق مريح للأذن (1.6 ثانية)',
    durationSec: 1.6,
  },
  {
    id: 'sparkle-drop',
    nameEn: 'Delicate Sparkle',
    nameAr: 'بريق لطيف',
    descriptionEn: 'Light harp-like rising sparkle (1.2s)',
    descriptionAr: 'نغمة متلألئة خفيفة ومبهجة (1.2 ثانية)',
    durationSec: 1.2,
  },
  {
    id: 'morning-dew',
    nameEn: 'Morning Dew',
    nameAr: 'قطرة صباحية',
    descriptionEn: 'Calm water-drop kalimba chord (1.3s)',
    descriptionAr: 'صوت قطرة صباحية هادئة (1.3 ثانية)',
    durationSec: 1.3,
  },
];

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine',
) {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  // Soft Attack-Decay envelope (no harsh clicks)
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), start + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.04);
}

/**
 * Plays one of YOUMI's original synthesized gentle notification sounds.
 * Must be triggered by a user gesture (or already-unlocked AudioContext).
 */
export async function playNotificationSound(
  soundId: NotificationSoundId,
  volume = 0.65,
): Promise<{ok: boolean; reason?: string}> {
  const ctx = getAudioContext();
  if (!ctx) return {ok: false, reason: 'audio_unavailable'};

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    return {ok: false, reason: 'autoplay_blocked'};
  }

  const master = Math.max(0.04, Math.min(1, volume)) * 0.28;

  switch (soundId) {
    case 'soft-chime': {
      // C5 -> E5 -> G5 soft pastel celesta chime
      scheduleTone(ctx, 523.25, 0.0, 0.85, master * 0.85, 'sine');
      scheduleTone(ctx, 1046.5, 0.0, 0.5, master * 0.18, 'triangle');
      scheduleTone(ctx, 659.25, 0.16, 0.9, master * 0.8, 'sine');
      scheduleTone(ctx, 783.99, 0.34, 1.05, master * 0.9, 'sine');
      scheduleTone(ctx, 1567.98, 0.34, 0.6, master * 0.14, 'sine');
      break;
    }
    case 'gentle-bell': {
      // Warm soothing bell around A5 with soft harmonic overtone
      scheduleTone(ctx, 880.0, 0.0, 1.5, master * 0.72, 'sine');
      scheduleTone(ctx, 1760.0, 0.0, 0.95, master * 0.22, 'sine');
      scheduleTone(ctx, 1318.5, 0.02, 1.15, master * 0.16, 'triangle');
      scheduleTone(ctx, 587.33, 0.18, 1.4, master * 0.4, 'sine');
      break;
    }
    case 'sparkle-drop': {
      // Delicate harp-like arpeggio G5 -> B5 -> D6 -> G6
      scheduleTone(ctx, 783.99, 0.0, 0.55, master * 0.62, 'sine');
      scheduleTone(ctx, 987.77, 0.1, 0.6, master * 0.66, 'sine');
      scheduleTone(ctx, 1174.66, 0.2, 0.7, master * 0.7, 'sine');
      scheduleTone(ctx, 1567.98, 0.32, 0.85, master * 0.55, 'triangle');
      break;
    }
    case 'morning-dew': {
      // Serene water-drop kalimba feel with gentle pitch glide
      const start = ctx.currentTime;
      const dropOsc = ctx.createOscillator();
      const dropGain = ctx.createGain();
      dropOsc.type = 'sine';
      dropOsc.frequency.setValueAtTime(620, start);
      dropOsc.frequency.exponentialRampToValueAtTime(930, start + 0.14);
      dropGain.gain.setValueAtTime(0.0001, start);
      dropGain.gain.exponentialRampToValueAtTime(master * 0.78, start + 0.02);
      dropGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      dropOsc.connect(dropGain);
      dropGain.connect(ctx.destination);
      dropOsc.start(start);
      dropOsc.stop(start + 0.6);

      scheduleTone(ctx, 523.25, 0.16, 1.1, master * 0.55, 'sine');
      scheduleTone(ctx, 783.99, 0.28, 1.0, master * 0.45, 'sine');
      break;
    }
  }

  return {ok: true};
}
