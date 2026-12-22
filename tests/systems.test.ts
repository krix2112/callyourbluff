import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../src/systems/rng';
import { TaskManager } from '../src/systems/TaskManager';
import { CrewAISystem } from '../src/systems/CrewAI';
import { EventDirector } from '../src/systems/EventDirector';
import { HALL_COLS, HALL_ROWS, buildWalkGrid, findWaypointPath } from '../src/content/hallMap';

describe('TaskManager', () => {
  it('assigns initial tasks deterministically from seed and tracks completion/expiry', () => {
    const a = new TaskManager(createSeededRng('task-seed'), 'sprint');
    const b = new TaskManager(createSeededRng('task-seed'), 'sprint');
    expect(a.getAll().map((t) => `${t.desk}:${t.title}`)).toEqual(b.getAll().map((t) => `${t.desk}:${t.title}`));

    const first = a.getOpen()[0]!;
    a.completeTask(first.id, 'player');
    expect(a.getCompletedCount()).toBe(1);
    expect(a.getTeamProgressRatio()).toBeGreaterThan(0);

    a.update(120, () => {});
    expect(a.getAll().some((t) => t.status === 'expired')).toBe(true);
  });

  it('checks role match bonuses properly', () => {
    const tm = new TaskManager(createSeededRng(1), 'sprint');
    expect(tm.isRoleMatch('backend', 'api')).toBe(true);
    expect(tm.isRoleMatch('ml', 'ml')).toBe(true);
    expect(tm.isRoleMatch('frontend', 'deploy')).toBe(false);
  });
});

describe('CrewAISystem & slacker selection', () => {
  it('selects crew and slacker deterministically for a seed', () => {
    const c1 = new CrewAISystem(createSeededRng('crew-2026'), 0, 1);
    const c2 = new CrewAISystem(createSeededRng('crew-2026'), 0, 1);
    expect(c1.bots.map((b) => b.profile.id)).toEqual(c2.bots.map((b) => b.profile.id));
    expect(c1.slackerId).toBe(c2.slackerId);
    expect(c1.slackerId).not.toBeNull();
  });

  it('resolves caught, wrong, and no-slacker votes accurately', () => {
    const withSlacker = new CrewAISystem(createSeededRng('vote-a'), 0, 1);
    const innocent = withSlacker.bots.find((b) => !b.isSlacker)!;
    expect(withSlacker.resolveVote(withSlacker.slackerId!).outcome).toBe('caught');
    expect(withSlacker.resolveVote(innocent.profile.id).outcome).toBe('wrong');
    expect(withSlacker.resolveVote('skip').outcome).toBe('skip');

    const noSlacker = new CrewAISystem(createSeededRng('vote-b'), 0, 0);
    expect(noSlacker.slackerId).toBeNull();
    expect(noSlacker.resolveVote(noSlacker.bots[0]!.profile.id).outcome).toBe('no_slacker');
  });
});

describe('Hall tilemap & EventDirector', () => {
  it('builds a 64x36 walkable grid with valid BFS paths between rooms', () => {
    const grid = buildWalkGrid();
    expect(grid.length).toBe(HALL_ROWS);
    expect(grid[0]!.length).toBe(HALL_COLS);
    const path = findWaypointPath('code-c', 'srv-c');
    expect(path.length).toBeGreaterThanOrEqual(4);
    expect(path[0]!.id).toBe('code-c');
    expect(path[path.length - 1]!.id).toBe('srv-c');
  });

  it('spawns seeded chaos events and locks expected desks', () => {
    const ed = new EventDirector(createSeededRng('chaos-1'));
    const ev = ed.spawn('wifi_outage', 30);
    expect(ev.lockedDesks).toContain('api');
    expect(ev.lockedDesks).toContain('deploy');
    expect(ed.isDeskLocked('api')).toBe(true);
    ed.resolveActive();
    expect(ed.isDeskLocked('api')).toBe(false);
  });
});
