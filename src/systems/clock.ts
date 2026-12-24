import type { Memory } from '../story/memory';
import type { MapId } from '../world/types';

/**
 * Time in Aetheria: days and nights, four seasons, the weather,
 * and the festivals that follow the real calendar.
 *
 * One day in the game lasts 20 real minutes. Each season lasts 3 game days.
 * The clock is part of the save (flag 'clockMs').
 */

export const DAY_MS = 20 * 60 * 1000;
export const DAYS_PER_SEASON = 3;
const START_HOUR = 8;

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export type Season = (typeof SEASONS)[number];
export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog';
/** festivals: from the real date */
export type GameEvent = 'winter-festival' | 'harvest-night' | null;

export const WEATHER_NAMES: Record<Weather, string> = {
  clear: 'Clear',
  cloudy: 'Cloudy',
  rain: 'Rain',
  storm: 'Storm',
  snow: 'Snow',
  fog: 'Fog',
};

export interface ClockState {
  /** day number, starting at 1 */
  day: number;
  /** 0..24 */
  hour: number;
  season: Season;
  weather: Weather;
  /** how bright the sky is: 0 deep night .. 1 full day */
  light: number;
  /** 0..1 sunrise / sunset glow (warm colours) */
  dusk: number;
  event: GameEvent;
}

/** Places under a roof or below the ground: no sky, no weather. */
const INDOOR = new Set<MapId>(['undercroft', 'abyss', 'destiny']);
/** Above the clouds: never rain or snow. */
const ABOVE_CLOUDS = new Set<MapId>(['skyhaven']);

export function hasSky(map: MapId): boolean {
  return !INDOOR.has(map);
}

/** Moves time forward (called every frame by the world). */
export function advanceClock(m: Memory, ms: number): void {
  m.set('clockMs', clockMs(m) + ms);
}

export function clockMs(m: Memory): number {
  const v = m.get('clockMs');
  return typeof v === 'number' ? v : (START_HOUR / 24) * DAY_MS;
}

/** The festival of today's real date, if any. */
export function currentEvent(date = new Date()): GameEvent {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if ((month === 12 && day >= 15) || (month === 1 && day <= 6)) return 'winter-festival';
  if ((month === 10 && day >= 24) || (month === 11 && day <= 3)) return 'harvest-night';
  return null;
}

/** small repeatable random number from a whole number */
function hash(n: number): number {
  let x = (n * 2654435761) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519) >>> 0;
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}

const WEATHER_CHANCES: Record<Season, [Weather, number][]> = {
  Spring: [['clear', 0.45], ['cloudy', 0.2], ['rain', 0.25], ['fog', 0.1]],
  Summer: [['clear', 0.65], ['cloudy', 0.15], ['storm', 0.12], ['rain', 0.08]],
  Autumn: [['cloudy', 0.3], ['rain', 0.3], ['fog', 0.2], ['clear', 0.15], ['storm', 0.05]],
  Winter: [['snow', 0.45], ['cloudy', 0.25], ['clear', 0.2], ['fog', 0.1]],
};

export function clockNow(m: Memory, map: MapId): ClockState {
  const ms = clockMs(m);
  const dayIndex = Math.floor(ms / DAY_MS);
  const hour = ((ms % DAY_MS) / DAY_MS) * 24;
  const season = SEASONS[Math.floor(dayIndex / DAYS_PER_SEASON) % 4];
  const event = currentEvent();

  // the weather changes every 6 game hours
  const slot = dayIndex * 4 + Math.floor(hour / 6);
  let weather: Weather = 'clear';
  if (hasSky(map)) {
    const r = hash(slot + 17);
    let acc = 0;
    for (const [w, chance] of WEATHER_CHANCES[event === 'winter-festival' ? 'Winter' : season]) {
      acc += chance;
      if (r < acc) {
        weather = w;
        break;
      }
    }
    if (ABOVE_CLOUDS.has(map) && (weather === 'rain' || weather === 'snow' || weather === 'storm' || weather === 'fog')) weather = 'cloudy';
  }

  // daylight: night 20h-5h, sunrise 5h-8h, sunset 17h-20h
  let light: number;
  if (hour < 5 || hour >= 20) light = 0;
  else if (hour < 8) light = (hour - 5) / 3;
  else if (hour < 17) light = 1;
  else light = 1 - (hour - 17) / 3;
  light = light * light * (3 - 2 * light); // smooth
  const dusk = hour >= 5 && hour < 9 ? 1 - Math.abs(hour - 6.5) / 2.5 : hour >= 16 && hour < 21 ? 1 - Math.abs(hour - 18.5) / 2.5 : 0;

  return { day: dayIndex + 1, hour, season, weather, light, dusk: Math.max(0, dusk), event };
}

export function timeLabel(c: ClockState): string {
  const h = Math.floor(c.hour);
  const min = Math.floor((c.hour - h) * 60 / 10) * 10;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}
