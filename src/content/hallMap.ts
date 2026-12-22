import { PALETTE } from '../config/palette';
import { CREW_BALANCE } from '../data/balance';
import type { DeskType } from './roster';
import { WORLD_TEX } from '../systems/art';

export interface RoomDef {
  id: string;
  name: string;
  x: number; // tile coords inclusive
  y: number;
  w: number;
  h: number;
  floorTex: string;
  mapColor: number;
  tint: number;
  tintAlpha: number;
}

export interface DeskPlacement {
  id: string;
  deskType: DeskType;
  label: string;
  roomId: string;
  tileX: number;
  tileY: number;
}

export interface PropPlacement {
  kind: 'standup' | 'board' | 'router' | 'espresso' | 'couch' | 'plant' | 'rack';
  tileX: number;
  tileY: number;
}

export interface Waypoint {
  id: string;
  tileX: number;
  tileY: number;
  neighbors: readonly string[];
}

export const HALL_COLS = CREW_BALANCE.hall.cols; // 64
export const HALL_ROWS = CREW_BALANCE.hall.rows; // 36
export const HALL_TILE = CREW_BALANCE.hall.tileSize; // 16
export const HALL_WORLD_W = HALL_COLS * HALL_TILE; // 1024
export const HALL_WORLD_H = HALL_ROWS * HALL_TILE; // 576

/**
 * 7 themed rooms + Judges' Booth joined by wide central horizontal (y=16..19)
 * and vertical (x=30..33) corridors on the 64x36 grid.
 */
export const HALL_ROOMS: readonly RoomDef[] = [
  { id: 'code', name: 'Code Lab', x: 3, y: 3, w: 18, h: 12, floorTex: WORLD_TEX.floorCode, mapColor: PALETTE.navy, tint: PALETTE.sky, tintAlpha: 0.05 },
  { id: 'main', name: 'Main Hall', x: 24, y: 3, w: 16, h: 12, floorTex: WORLD_TEX.floorMain, mapColor: PALETTE.floorWarm, tint: PALETTE.gold, tintAlpha: 0.04 },
  { id: 'ml', name: 'ML Lab', x: 43, y: 3, w: 18, h: 12, floorTex: WORLD_TEX.floorMl, mapColor: PALETTE.forest, tint: PALETTE.lime, tintAlpha: 0.05 },
  { id: 'backend', name: 'Backend Bay', x: 3, y: 21, w: 14, h: 12, floorTex: WORLD_TEX.floorBackend, mapColor: PALETTE.teal, tint: PALETTE.mint, tintAlpha: 0.05 },
  { id: 'design', name: 'Design Studio', x: 19, y: 21, w: 13, h: 12, floorTex: WORLD_TEX.floorDesign, mapColor: PALETTE.indigo, tint: PALETTE.pink, tintAlpha: 0.06 },
  { id: 'cafe', name: 'Cafeteria', x: 34, y: 21, w: 13, h: 12, floorTex: WORLD_TEX.floorCafe, mapColor: PALETTE.woodDark, tint: PALETTE.amber, tintAlpha: 0.07 },
  { id: 'server', name: 'Server Room', x: 49, y: 21, w: 12, h: 12, floorTex: WORLD_TEX.floorServer, mapColor: PALETTE.charcoal, tint: PALETTE.mint, tintAlpha: 0.06 },
  { id: 'judges', name: "Judges' Booth", x: 27, y: 15, w: 10, h: 6, floorTex: WORLD_TEX.floorJudges, mapColor: PALETTE.plum, tint: PALETTE.gold, tintAlpha: 0.05 },
];

export const HALL_DESKS: readonly DeskPlacement[] = [
  { id: 'desk-debug', deskType: 'debug', label: 'DEBUG DESK', roomId: 'code', tileX: 8, tileY: 7 },
  { id: 'desk-algo', deskType: 'algo', label: 'ALGO ARENA', roomId: 'code', tileX: 16, tileY: 7 },
  { id: 'desk-ml', deskType: 'ml', label: 'ML LAB', roomId: 'ml', tileX: 52, tileY: 7 },
  { id: 'desk-api', deskType: 'api', label: 'API BAY', roomId: 'backend', tileX: 9, tileY: 26 },
  { id: 'desk-design', deskType: 'design', label: 'DESIGN STUDIO', roomId: 'design', tileX: 25, tileY: 26 },
  { id: 'desk-deploy', deskType: 'deploy', label: 'DEPLOY DESK', roomId: 'server', tileX: 55, tileY: 26 },
  { id: 'desk-pitch', deskType: 'pitch', label: 'PITCH BOOTH', roomId: 'judges', tileX: 32, tileY: 18 },
];

export const HALL_PROPS: readonly PropPlacement[] = [
  { kind: 'standup', tileX: 32, tileY: 9 },
  { kind: 'board', tileX: 27, tileY: 5 },
  { kind: 'router', tileX: 58, tileY: 23 },
  { kind: 'espresso', tileX: 40, tileY: 23 },
  { kind: 'couch', tileX: 43, tileY: 29 },
  { kind: 'rack', tileX: 51, tileY: 23 },
  { kind: 'rack', tileX: 59, tileY: 29 },
  { kind: 'plant', tileX: 5, tileY: 5 },
  { kind: 'plant', tileX: 19, tileY: 12 },
  { kind: 'plant', tileX: 38, tileY: 5 },
  { kind: 'plant', tileX: 45, tileY: 5 },
  { kind: 'plant', tileX: 59, tileY: 12 },
  { kind: 'plant', tileX: 36, tileY: 30 },
];

/** Waypoint graph spanning corridors and every room for clean bot/judge pathfinding. */
export const HALL_WAYPOINTS: readonly Waypoint[] = [
  { id: 'main-c', tileX: 32, tileY: 12, neighbors: ['hall-n', 'code-door', 'ml-door', 'judges-c'] },
  { id: 'hall-n', tileX: 32, tileY: 17, neighbors: ['main-c', 'cor-w', 'cor-e', 'judges-c'] },
  { id: 'cor-w', tileX: 12, tileY: 17, neighbors: ['hall-n', 'code-door', 'back-door', 'des-door'] },
  { id: 'cor-e', tileX: 52, tileY: 17, neighbors: ['hall-n', 'ml-door', 'cafe-door', 'srv-door'] },
  { id: 'code-door', tileX: 12, tileY: 14, neighbors: ['cor-w', 'code-c', 'main-c'] },
  { id: 'code-c', tileX: 12, tileY: 9, neighbors: ['code-door'] },
  { id: 'ml-door', tileX: 52, tileY: 14, neighbors: ['cor-e', 'ml-c', 'main-c'] },
  { id: 'ml-c', tileX: 52, tileY: 9, neighbors: ['ml-door'] },
  { id: 'back-door', tileX: 10, tileY: 20, neighbors: ['cor-w', 'back-c'] },
  { id: 'back-c', tileX: 9, tileY: 28, neighbors: ['back-door'] },
  { id: 'des-door', tileX: 25, tileY: 20, neighbors: ['cor-w', 'des-c', 'judges-c'] },
  { id: 'des-c', tileX: 25, tileY: 28, neighbors: ['des-door'] },
  { id: 'cafe-door', tileX: 40, tileY: 20, neighbors: ['cor-e', 'cafe-c', 'judges-c'] },
  { id: 'cafe-c', tileX: 40, tileY: 27, neighbors: ['cafe-door'] },
  { id: 'srv-door', tileX: 55, tileY: 20, neighbors: ['cor-e', 'srv-c'] },
  { id: 'srv-c', tileX: 55, tileY: 28, neighbors: ['srv-door'] },
  { id: 'judges-c', tileX: 32, tileY: 18, neighbors: ['hall-n', 'des-door', 'cafe-door'] },
];

export const ROOM_WAYPOINT: Record<string, string> = {
  main: 'main-c',
  code: 'code-c',
  ml: 'ml-c',
  backend: 'back-c',
  design: 'des-c',
  cafe: 'cafe-c',
  server: 'srv-c',
  judges: 'judges-c',
};

/** 0 = walkable floor, 1 = solid wall tile. */
export function buildWalkGrid(): number[][] {
  const grid: number[][] = Array.from({ length: HALL_ROWS }, () => Array(HALL_COLS).fill(1));
  const carve = (x: number, y: number, w: number, h: number): void => {
    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        if (ry >= 1 && ry < HALL_ROWS - 1 && rx >= 1 && rx < HALL_COLS - 1) grid[ry]![rx] = 0;
      }
    }
  };

  // Carve rooms
  for (const r of HALL_ROOMS) carve(r.x, r.y, r.w, r.h);
  // Carve central corridors
  carve(4, 16, 56, 4);
  carve(30, 4, 4, 28);
  // Carve doorways connecting every room to central corridors
  carve(10, 14, 4, 3); // Code Lab -> corridor
  carve(50, 14, 4, 3); // ML Lab -> corridor
  carve(8, 19, 4, 3);  // Backend Bay -> corridor
  carve(23, 19, 4, 3); // Design Studio -> corridor
  carve(38, 19, 4, 3); // Cafeteria -> corridor
  carve(53, 19, 4, 3); // Server Room -> corridor
  carve(30, 14, 4, 3); // Main Hall -> corridor
  return grid;
}

export function getRoomAtTile(tx: number, ty: number): RoomDef | undefined {
  return HALL_ROOMS.find((r) => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h);
}

export function findNearestWaypoint(tx: number, ty: number): Waypoint {
  let best = HALL_WAYPOINTS[0]!;
  let bestD = Infinity;
  for (const wp of HALL_WAYPOINTS) {
    const d = Math.hypot(wp.tileX - tx, wp.tileY - ty);
    if (d < bestD) { bestD = d; best = wp; }
  }
  return best;
}

/** Deterministic BFS shortest path across the hall waypoint graph. */
export function findWaypointPath(fromId: string, toId: string): Waypoint[] {
  if (fromId === toId) {
    const wp = HALL_WAYPOINTS.find((w) => w.id === toId);
    return wp ? [wp] : [];
  }
  const byId = new Map(HALL_WAYPOINTS.map((w) => [w.id, w]));
  const queue: string[][] = [[fromId]];
  const visited = new Set([fromId]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const last = path[path.length - 1]!;
    if (last === toId) return path.map((id) => byId.get(id)!).filter(Boolean);
    const node = byId.get(last);
    if (!node) continue;
    for (const n of node.neighbors) {
      if (!visited.has(n)) {
        visited.add(n);
        queue.push([...path, n]);
      }
    }
  }
  const fallback = byId.get(toId);
  return fallback ? [fallback] : [];
}
