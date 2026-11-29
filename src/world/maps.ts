import { buildAbyss } from './abyssMap';
import { buildAcademy } from './academyMap';
import { buildCrossroads } from './crossroadsMap';
import { buildDrake } from './drakeMap';
import { buildEldra } from './eldraMap';
import { buildHomestead } from './homesteadMap';
import { buildSkyHaven } from './skyhavenMap';
import { buildDestiny } from './destinyMap';
import { buildLunaris } from './lunarisMap';
import type { MapId, WorldMap } from './types';
import { buildUndercroft } from './undercroftMap';
import { buildVillage } from './villageMap';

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
};

export function buildMap(id: MapId): WorldMap {
  return (BUILDERS[id] ?? buildVillage)();
}

export function isMapId(id: unknown): id is MapId {
  return typeof id === 'string' && id in BUILDERS;
}
