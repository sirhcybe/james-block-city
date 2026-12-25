import { describe, expect, it } from 'vitest';
import { NATIVITY_PIECES } from '../../src/art/nativity';
import { loadContent } from '../../src/content';
import { buildRoadGraph, buildSeaGrid, buildWalkGrid, loadWorld } from '../../src/content/world';
import { PathFinder } from '../../src/iso/path';
import { GameState } from '../../src/systems/GameState';
import {
  finaleOffer,
  isJobMission,
  MissionRun,
  nextMission,
  rescueOffer,
  specialOffer,
} from '../../src/systems/missions';

const content = loadContent();
const world = loadWorld();
const storage = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('Church Square and Nativity map (spec 011 AC3)', () => {
  it('has the church, two hero Christmas trees, and the pastor marker east of Parkside', () => {
    const church = world.buildings.find((b) => b.kind === 'church');
    expect(church).toBeDefined();
    expect(church!.id).toBe('church');
    expect(church!.gx).toBeGreaterThanOrEqual(55);
    expect(world.buildings.filter((b) => b.kind === 'xmastree')).toHaveLength(2);
    expect(world.markers.pastor).toBeDefined();
    expect(world.markers['church-visit']).toBeDefined();
    expect(world.markers['nativity-center']).toBeDefined();
    expect(world.markers.pastor!.gx).toBeGreaterThanOrEqual(55);
  });

  it('connects Church Square to Parkside with full 2-lane road loops and leaves open sea east', () => {
    const car = buildRoadGraph(world, 'car');
    const start = car.get(6, 10)!;
    const seen = new Set([start.id]);
    const q = [start];
    while (q.length) {
      const n = q.shift()!;
      for (const id of n.links) {
        if (!seen.has(id)) {
          seen.add(id);
          q.push(car.node(id));
        }
      }
    }
    // Crossings from Parkside into Church Square at x=54 (y=48 and y=58) and east loop at x=70.
    for (const id of ['54,48', '54,58', '62,48', '62,58', '70,48', '70,53', '70,58'])
      expect(seen.has(id), id).toBe(true);

    // Rescue boat can still sail east around Church Square down to the south coast.
    const sea = buildSeaGrid(world, new Set(['dock']));
    const pf = new PathFinder(sea);
    const from = world.markers['rescue-boat']!;
    expect(pf.find({ x: from.gx, y: from.gy }, { x: 75.5, y: 52.5 })).not.toBeNull();
    expect(pf.find({ x: from.gx, y: from.gy }, { x: 30.5, y: 64.5 })).not.toBeNull();
  });

  it('every Church Square spot and all 8 Nativity pieces are walkable from spawn without the bridge', () => {
    const grid = buildWalkGrid(world);
    const pf = new PathFinder(grid);
    const s = world.spawn;
    const nativity = content.missions.find((m) => m.id === 'nativity-mission')!;
    const collect = nativity.goals[0]!;
    expect(collect.type).toBe('collectSet');
    if (collect.type !== 'collectSet') return;

    expect(collect.pieces.map((p) => p.id)).toEqual([...NATIVITY_PIECES]);
    for (const id of ['pastor', 'church-visit', 'nativity-center']) {
      const m = world.markers[id]!;
      expect(grid.isWalkable(Math.floor(m.gx), Math.floor(m.gy)), id).toBe(true);
      expect(pf.find({ x: s.gx, y: s.gy }, { x: m.gx, y: m.gy }), id).not.toBeNull();
    }
    for (const p of collect.pieces) {
      const m = world.markers[p.spot]!;
      expect(m, p.spot).toBeDefined();
      expect(grid.isWalkable(Math.floor(m.gx), Math.floor(m.gy)), p.spot).toBe(true);
      expect(pf.find({ x: s.gx, y: s.gy }, { x: m.gx, y: m.gy }), p.spot).not.toBeNull();
    }
  });
});

describe('Nativity special mission (spec 011 AC5–AC7)', () => {
  const nativity = content.missions.find((m) => m.id === 'nativity-mission')!;

  it('is special tier and never interferes with job missions, boards, rescues, or the finale', () => {
    expect(nativity.tier).toBe('special');
    expect(isJobMission(nativity)).toBe(false);
    expect(nativity.reward.coins).toBe(40);
    const fresh = { badges: [], owned: [], missionsDone: {} };
    expect(specialOffer(content.missions, fresh)?.id).toBe('nativity-mission');
    expect(nextMission(content.missions, 'cop', fresh)?.id).toBe('first-day');
    expect(rescueOffer(content.missions, 'cop', fresh)).toBeNull();
    expect(finaleOffer(content.missions, fresh)).toBeNull();
    expect(
      specialOffer(content.missions, {
        badges: [],
        owned: ['nativity-done'],
        missionsDone: { 'nativity-mission': 3 },
      }),
    ).toBeNull();
  });

  it('collectSet accepts all 8 pieces in any order, ignores duplicates, then requires visiting pastor', () => {
    const run = new MissionRun(nativity, 0);
    const reversed = [...NATIVITY_PIECES].reverse();
    for (let i = 0; i < reversed.length - 1; i++) {
      expect(run.notify({ type: 'collected', piece: reversed[i]! }, 1000 * (i + 1))).toBe('part');
    }
    expect(run.notify({ type: 'collected', piece: reversed[0]! }, 8000)).toBeNull();
    expect(run.notify({ type: 'collected', piece: 'nope' }, 8000)).toBeNull();
    expect(run.notify({ type: 'reached', target: 'pastor' }, 8500)).toBeNull();
    expect(run.notify({ type: 'collected', piece: reversed.at(-1)! }, 9000)).toBe('goal');
    expect(run.goal).toEqual({ type: 'goTo', target: 'pastor' });
    expect(run.notify({ type: 'reached', target: 'pastor' }, 15_000)).toBe('complete');
    expect(run.stars()).toBe(3);
  });

  it('GameState awards 40 coins, persists progress, and keeps current uniform unchanged', () => {
    const st = storage();
    const g = new GameState(content, st);
    g.forceJob('fire');
    const run = g.startMission('nativity-mission', 0);
    for (const id of NATIVITY_PIECES) run.notify({ type: 'collected', piece: id }, 5000);
    run.notify({ type: 'reached', target: 'pastor' }, 10_000);
    const res = g.completeMission();
    expect(res).toEqual({ stars: 3, coins: 40, badge: null });
    expect(g.job).toBe('fire');
    g.give('nativity-done');
    g.save.flush();

    const reloaded = new GameState(content, st);
    expect(reloaded.economy.coins).toBe(40);
    expect(reloaded.stars('nativity-mission')).toBe(3);
    expect(reloaded.owns('nativity-done')).toBe(true);
  });

  it('all Christmas and Nativity voice lines exist', () => {
    for (const line of [
      'church-welcome',
      'intro-nativity',
      'nativity-got-one',
      'nativity-halfway',
      'nativity-one-left',
      'nativity-all-found',
      'hint-nativity',
      'hint-church',
      'done-nativity',
      'pastor-after',
    ]) {
      expect(content.voice[line], line).toBeTruthy();
    }
  });
});
