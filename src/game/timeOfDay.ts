/**
 * Day and night cycle: a game clock and the light it produces. Pure (no PixiJS, no DOM), so it is unit-tested and
 * shared by the GPU shader, the CPU rasteriser and the billboard renderer.
 *
 * Noon is neutral (brightness 1, white tint) so the daytime look is the unmodified art; everything else tints it.
 * Night never goes below `MIN_BRIGHTNESS`, so mobs and walls stay readable.
 */

export type Rgb = readonly [number, number, number];

export interface LightState {
  /** Multiplier on lit surfaces (walls, floor, billboards), `MIN_BRIGHTNESS`..1. */
  brightness: number;
  /** Colour multiplier on lit surfaces: warm at dawn and dusk, cool blue at night. */
  tint: Rgb;
  /** Colour distant surfaces fade to (and the sky's horizon): already lit, not multiplied again. */
  fog: Rgb;
  /** Colour multiplier on the sky panorama (carries the night darkening itself). */
  skyTint: Rgb;
  /** 0 (no stars) .. 1 (full night sky). */
  stars: number;
}

export const MIN_BRIGHTNESS = 0.32;
/** Real seconds in one game day. */
export const DAY_LENGTH_SECONDS = 12 * 60;
/** The clock a new game starts at (morning). */
export const START_HOUR = 8;
/** Noon: the neutral look, used when the clock is frozen without a value. */
export const NOON = 12;

interface Key {
  hour: number;
  brightness: number;
  tint: Rgb;
  fog: Rgb;
  skyTint: Rgb;
  stars: number;
}

// Hour keyframes, interpolated smoothly; the last key repeats the first at 24 so the cycle wraps.
const NIGHT_TINT: Rgb = [0.55, 0.66, 1.0];
const NIGHT_FOG: Rgb = [0.06, 0.08, 0.18];
const NIGHT_SKY: Rgb = [0.2, 0.26, 0.55];
const KEYS: readonly Key[] = [
  { hour: 0, brightness: MIN_BRIGHTNESS, tint: NIGHT_TINT, fog: NIGHT_FOG, skyTint: NIGHT_SKY, stars: 1 },
  { hour: 5, brightness: MIN_BRIGHTNESS, tint: NIGHT_TINT, fog: NIGHT_FOG, skyTint: NIGHT_SKY, stars: 1 },
  { hour: 6.5, brightness: 0.72, tint: [1.0, 0.74, 0.58], fog: [0.95, 0.62, 0.5], skyTint: [1.0, 0.7, 0.6], stars: 0.25 },
  { hour: 8, brightness: 0.95, tint: [1.0, 0.95, 0.88], fog: [0.74, 0.84, 0.93], skyTint: [1, 1, 1], stars: 0 },
  { hour: 12, brightness: 1, tint: [1, 1, 1], fog: [0.78, 0.88, 0.97], skyTint: [1, 1, 1], stars: 0 },
  { hour: 17, brightness: 0.95, tint: [1.0, 0.95, 0.86], fog: [0.8, 0.84, 0.88], skyTint: [1, 0.97, 0.92], stars: 0 },
  { hour: 19, brightness: 0.7, tint: [1.0, 0.66, 0.44], fog: [0.95, 0.55, 0.34], skyTint: [1.0, 0.62, 0.48], stars: 0.2 },
  { hour: 20.5, brightness: 0.42, tint: [0.72, 0.6, 0.95], fog: [0.2, 0.15, 0.3], skyTint: [0.42, 0.36, 0.72], stars: 0.8 },
  { hour: 22, brightness: MIN_BRIGHTNESS, tint: NIGHT_TINT, fog: NIGHT_FOG, skyTint: NIGHT_SKY, stars: 1 },
  { hour: 24, brightness: MIN_BRIGHTNESS, tint: NIGHT_TINT, fog: NIGHT_FOG, skyTint: NIGHT_SKY, stars: 1 },
];

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Wrap any hour into [0, 24). */
export function wrapHour(hour: number): number {
  const h = hour % 24;
  return h < 0 ? h + 24 : h;
}

/** The light at a game hour (0..24, wrapped). */
export function lightAt(hour: number): LightState {
  const h = wrapHour(hour);
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1]!.hour) i++;
  const a = KEYS[i]!;
  const b = KEYS[i + 1]!;
  const t = smooth((h - a.hour) / (b.hour - a.hour));
  return {
    brightness: lerp(a.brightness, b.brightness, t),
    tint: lerp3(a.tint, b.tint, t),
    fog: lerp3(a.fog, b.fog, t),
    skyTint: lerp3(a.skyTint, b.skyTint, t),
    stars: lerp(a.stars, b.stars, t),
  };
}

export interface ClockOptions {
  /** `?time=` value: a number freezes the clock at that hour, "auto" or null runs it. */
  frozenHour: number | null;
  startHour: number;
  dayLengthSeconds: number;
}

/**
 * Clock settings from the URL query and the environment. `?time=12` freezes the clock at 12:00; `?time=auto`
 * runs it. Browsers driven by automation (`navigator.webdriver`, which is how the BDD suite runs) default to a
 * frozen noon so screenshots and scenarios stay deterministic.
 */
export function clockOptions(search: string, automated: boolean): ClockOptions {
  const raw = new URLSearchParams(search).get("time");
  const base = { startHour: START_HOUR, dayLengthSeconds: DAY_LENGTH_SECONDS };
  if (raw === "auto") return { ...base, frozenHour: null };
  if (raw !== null && raw.trim() !== "" && Number.isFinite(Number(raw))) return { ...base, frozenHour: wrapHour(Number(raw)) };
  return { ...base, frozenHour: automated ? NOON : null };
}

/** Game hour for `elapsedSeconds` of play. */
export function hourAt(elapsedSeconds: number, options: ClockOptions): number {
  if (options.frozenHour !== null) return options.frozenHour;
  return wrapHour(options.startHour + (elapsedSeconds / options.dayLengthSeconds) * 24);
}

/** "HH:MM" for the HUD. */
export function formatClock(hour: number): string {
  const total = Math.floor(wrapHour(hour) * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** Billboard tint (0xRRGGBB): the light as one multiplier, with a readability floor for mobs. */
export function billboardTint(light: LightState): number {
  const c = (v: number) => Math.round(Math.min(1, Math.max(0, v * Math.max(light.brightness, 0.4))) * 255);
  return (c(light.tint[0]) << 16) | (c(light.tint[1]) << 8) | c(light.tint[2]);
}

/** True when two light states differ enough to be worth a repaint. */
export function lightChanged(a: LightState | null, b: LightState): boolean {
  if (!a) return true;
  return (
    Math.abs(a.brightness - b.brightness) > 0.004 ||
    Math.abs(a.stars - b.stars) > 0.01 ||
    a.tint.some((v, i) => Math.abs(v - b.tint[i]!) > 0.004) ||
    a.fog.some((v, i) => Math.abs(v - b.fog[i]!) > 0.004)
  );
}
