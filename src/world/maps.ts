import { buildAbyss } from './abyssMap';
import { buildAcademy } from './academyMap';
import { buildCrossroads } from './crossroadsMap';
import { buildDrake } from './drakeMap';
import { buildEldra } from './eldraMap';
import { buildFair } from './fairMap';
import { buildHomestead } from './homesteadMap';
import { buildSkyHaven } from './skyhavenMap';
import { buildDestiny } from './destinyMap';
import { buildLunaris } from './lunarisMap';
import type { MapId, WorldMap } from './types';
import { waystoneFor } from './waystones';
import { buildUndercroft } from './undercroftMap';
import { buildVillage } from './villageMap';
import { addFestival } from './festivals';
import { addSideObjects } from './sideObjects';
import { addVisitors } from './visitors';

const BUILDERS: Record<MapId, () => WorldMap> = {
  village: buildVillage,
  academy: buildAcademy,
  undercroft: buildUndercroft,
  lunaris: buildLunaris,
  destiny: buildDestiny,
  crossroads: buildCrossroads,
  eldra: buildEldra,
  drake: buildDrake,
  abyss: buildAbyss,
  homestead: buildHomestead,
  skyhaven: buildSkyHaven,
  fair: buildFair,
};

export function buildMap(id: MapId): WorldMap {
  const map = (BUILDERS[id] ?? buildVillage)();
  // every main area has a waystone for fast travel
  const stone = waystoneFor(map.id);
  if (stone) {
    map.npcs.push(stone.npc);
    map.entries.waystone = stone.entry;
  }
  addFestival(map);
  addSideObjects(map);
  addVisitors(map);
  return map;
}

export const ALL_MAPS = Object.keys(BUILDERS) as MapId[];

export function isMapId(id: unknown): id is MapId {
  return typeof id === 'string' && id in BUILDERS;
}
