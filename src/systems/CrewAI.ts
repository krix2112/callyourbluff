import { CREW_BALANCE } from '../data/balance';
import { CREW_ROSTER, type CrewProfile } from '../content/roster';
import { HALL_DESKS, ROOM_WAYPOINT, findNearestWaypoint, findWaypointPath, type Waypoint } from '../content/hallMap';
import type { SeededRng } from './rng';
import type { ActiveTask, TaskManager } from './TaskManager';

export type BotState = 'idle' | 'walking' | 'working' | 'stuck' | 'cafe';

export interface EvidenceClue {
  id: string;
  timeSec: number;
  suspectId: string;
  suspectName: string;
  summary: string;
  source: 'sighting' | 'board' | 'sabotage' | 'comment';
}

export interface BotSnapshot {
  profile: CrewProfile;
  tileX: number;
  tileY: number;
  state: BotState;
  isSlacker: boolean;
  reportedRoom: string; // What the Team Board claims they're doing
  actualRoom: string;
  currentTaskId?: string;
  path: Waypoint[];
  workProgress: number; // 0..1
  pauseUntilSec: number;
  commits: number;
  fakeCommits: number;
  bubbleText: string;
  bubbleUntilSec: number;
}

export class CrewAISystem {
  public readonly bots: BotSnapshot[] = [];
  public readonly slackerId: string | null;
  public readonly clues: EvidenceClue[] = [];
  private clueSeq = 0;
  private lastSabotageSec = 0;

  constructor(private readonly rng: SeededRng, private readonly botSkillBonus = 0, forceSlackerChance?: number) {
    const chosen = this.rng.shuffle(CREW_ROSTER).slice(0, 3);
    const chance = forceSlackerChance ?? CREW_BALANCE.slacker.spawnChance;
    const hasSlacker = this.rng.chance(chance);
    this.slackerId = hasSlacker ? this.rng.pick(chosen).id : null;

    const starts = [
      { x: 28, y: 11 },
      { x: 35, y: 11 },
      { x: 32, y: 13 },
    ];

    chosen.forEach((profile, idx) => {
      const start = starts[idx]!;
      this.bots.push({
        profile,
        tileX: start.x,
        tileY: start.y,
        state: 'idle',
        isSlacker: profile.id === this.slackerId,
        reportedRoom: 'Main Hall',
        actualRoom: 'Main Hall',
        path: [],
        workProgress: 0,
        pauseUntilSec: 1.5 + idx * 1.1,
        commits: 0,
        fakeCommits: 0,
        bubbleText: '',
        bubbleUntilSec: 0,
      });
    });
  }

  addClue(timeSec: number, suspectId: string, suspectName: string, summary: string, source: EvidenceClue['source']): boolean {
    if (this.clues.some((c) => c.summary === summary)) return false;
    this.clueSeq += 1;
    this.clues.push({ id: `clue-${this.clueSeq}`, timeSec: Math.round(timeSec), suspectId, suspectName, summary, source });
    return true;
  }

  update(
    dtSec: number,
    elapsedSec: number,
    tasks: TaskManager,
    onBotCompleteTask: (bot: BotSnapshot, task: ActiveTask) => void,
    onSabotage: (bot: BotSnapshot, kind: 'spill' | 'rebreak', label: string) => void,
  ): void {
    const speedTiles = CREW_BALANCE.crew.botBaseSpeed / 16;

    for (const bot of this.bots) {
      if (bot.bubbleText && elapsedSec >= bot.bubbleUntilSec) bot.bubbleText = '';
      if (bot.state === 'stuck') continue;

      if (bot.state === 'walking' && bot.path.length > 0) {
        const next = bot.path[0]!;
        const dx = next.tileX - bot.tileX;
        const dy = next.tileY - bot.tileY;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.25) {
          bot.tileX = next.tileX;
          bot.tileY = next.tileY;
          bot.path.shift();
          if (bot.path.length === 0) {
            if (bot.currentTaskId && !bot.isSlacker) {
              bot.state = 'working';
              bot.workProgress = 0;
            } else if (bot.isSlacker && bot.actualRoom === 'Cafeteria') {
              bot.state = 'cafe';
              bot.pauseUntilSec = elapsedSec + 5.5;
              bot.reportedRoom = 'Code Lab'; // Lie on the Team Board!
              bot.fakeCommits += 1;
              bot.bubbleText = 'Brb... "compiling"';
              bot.bubbleUntilSec = elapsedSec + 3.2;
            } else {
              bot.state = 'working';
              bot.workProgress = 0;
            }
          }
        } else {
          const step = Math.min(dist, speedTiles * dtSec);
          bot.tileX += (dx / dist) * step;
          bot.tileY += (dy / dist) * step;
        }
        continue;
      }

      if (bot.state === 'working') {
        const skill = Math.max(0.4, Math.min(0.98, bot.profile.skill + this.botSkillBonus));
        const rate = (bot.isSlacker ? CREW_BALANCE.slacker.workFakeEfficiency : 0.14 * skill);
        bot.workProgress += rate * dtSec;
        if (bot.workProgress >= 1) {
          const task = bot.currentTaskId ? tasks.getAll().find((t) => t.id === bot.currentTaskId) : undefined;
          bot.workProgress = 0;
          bot.currentTaskId = undefined;
          if (bot.isSlacker) {
            bot.fakeCommits += 1;
            bot.state = 'idle';
            bot.pauseUntilSec = elapsedSec + 2.5;
            if (elapsedSec - this.lastSabotageSec >= CREW_BALANCE.slacker.sabotageCooldownSec) {
              this.lastSabotageSec = elapsedSec;
              const kind = this.rng.chance(0.55) ? 'rebreak' : 'spill';
              if (kind === 'rebreak') {
                const broken = tasks.rebreakTaskBySlacker(bot.profile.id, elapsedSec);
                if (broken) {
                  this.addClue(elapsedSec, bot.profile.id, bot.profile.name, `${broken.title} broke right after ${bot.profile.name} left!`, 'sabotage');
                  onSabotage(bot, 'rebreak', broken.title);
                }
              } else {
                this.addClue(elapsedSec, bot.profile.id, bot.profile.name, `Coffee spill appeared near ${bot.actualRoom} after ${bot.profile.name} passed.`, 'sabotage');
                onSabotage(bot, 'spill', bot.actualRoom);
              }
            }
          } else if (task && (task.status === 'open' || task.status === 'broken')) {
            if (this.rng.chance(0.14)) {
              bot.state = 'stuck';
              bot.bubbleText = 'Help [F]!';
              bot.bubbleUntilSec = elapsedSec + 18;
            } else {
              bot.commits += 1;
              tasks.completeTask(task.id, bot.profile.name);
              onBotCompleteTask(bot, task);
              bot.bubbleText = 'Pushed!';
              bot.bubbleUntilSec = elapsedSec + 2.5;
              bot.state = 'idle';
              bot.pauseUntilSec = elapsedSec + 2.2;
            }
          } else {
            bot.state = 'idle';
            bot.pauseUntilSec = elapsedSec + 2.0;
          }
        }
        continue;
      }

      if (elapsedSec < bot.pauseUntilSec) continue;

      // Pick next destination
      if (bot.isSlacker && this.rng.chance(CREW_BALANCE.slacker.cafeteriaDriftChance)) {
        const fromWp = findNearestWaypoint(bot.tileX, bot.tileY);
        bot.path = findWaypointPath(fromWp.id, ROOM_WAYPOINT.cafe!);
        bot.actualRoom = 'Cafeteria';
        bot.reportedRoom = 'Backend Bay';
        bot.currentTaskId = undefined;
        bot.state = 'walking';
        continue;
      }

      const candidates = tasks.getOpen().filter((t) => t.desk !== 'deploy');
      const task = candidates.length > 0 ? this.rng.pick(candidates) : undefined;
      if (task) {
        const desk = HALL_DESKS.find((d) => d.deskType === task.desk);
        const wpId = desk ? ROOM_WAYPOINT[desk.roomId] ?? 'main-c' : 'main-c';
        const fromWp = findNearestWaypoint(bot.tileX, bot.tileY);
        bot.path = findWaypointPath(fromWp.id, wpId);
        bot.currentTaskId = task.id;
        bot.actualRoom = desk ? desk.roomId : 'main';
        bot.reportedRoom = bot.actualRoom;
        bot.state = 'walking';
      } else {
        bot.pauseUntilSec = elapsedSec + 2.4;
      }
    }
  }

  assistBot(botId: string, elapsedSec: number): boolean {
    const bot = this.bots.find((b) => b.profile.id === botId);
    if (!bot || bot.state !== 'stuck') return false;
    bot.state = 'working';
    bot.workProgress = 0.72;
    bot.bubbleText = 'Thanks!';
    bot.bubbleUntilSec = elapsedSec + 2.6;
    return true;
  }

  getCommitGraphSummary(): Array<{ id: string; name: string; realCommits: number; noisyScore: number; reportedRoom: string; actualRoom: string }> {
    return this.bots.map((b) => ({
      id: b.profile.id,
      name: b.profile.name,
      realCommits: b.commits,
      noisyScore: b.isSlacker ? b.fakeCommits * 2 : b.commits,
      reportedRoom: b.reportedRoom,
      actualRoom: b.actualRoom,
    }));
  }

  resolveVote(suspectId: string | 'skip'): { outcome: 'caught' | 'wrong' | 'no_slacker' | 'skip'; revealName: string } {
    const revealName = this.slackerId ? (this.bots.find((b) => b.profile.id === this.slackerId)?.profile.name ?? 'Nobody') : 'Nobody';
    if (suspectId === 'skip') return { outcome: 'skip', revealName };
    if (!this.slackerId) return { outcome: 'no_slacker', revealName: 'Nobody' };
    if (suspectId === this.slackerId) return { outcome: 'caught', revealName };
    return { outcome: 'wrong', revealName };
  }
}
