import { CREW_BALANCE } from '../data/balance';
import type { AlgoOption, AlgoPuzzle, JudgeVerdictTag } from '../content/algoPuzzles';
import type { DebugSnippet } from '../content/debugSnippets';
import type { MlConfig } from '../content/mlConfigs';
import type { DesignLayout } from '../content/designLayouts';

export function evaluateDebugAnswer(
  snippet: DebugSnippet,
  pickedLine: number,
  pickedOption: number,
): { lineCorrect: boolean; fixCorrect: boolean; explanation: string } {
  const lineCorrect = pickedLine === snippet.bugLineIndex;
  const fixCorrect = lineCorrect && pickedOption === snippet.correctOptionIndex;
  return { lineCorrect, fixCorrect, explanation: snippet.explanation };
}

export interface AlgoTestRunOutput {
  verdict: JudgeVerdictTag;
  runtimeMs: number;
  note: string;
  results: Array<{ name: string; status: 'OK' | JudgeVerdictTag }>;
}

export function evaluateAlgoFill(puzzle: AlgoPuzzle, optionIndex: number): AlgoTestRunOutput {
  const opt: AlgoOption = puzzle.options![optionIndex]!;
  return buildTestOutput(puzzle, opt.verdict, opt.failTestIndex, opt.runtimeMs, opt.note);
}

export function evaluateAlgoParsons(puzzle: AlgoPuzzle, submittedLines: readonly string[]): AlgoTestRunOutput {
  const expected = puzzle.parsonsLines ?? [];
  let firstMismatch = -1;
  for (let i = 0; i < expected.length; i++) {
    if (submittedLines[i] !== expected[i]) {
      firstMismatch = i;
      break;
    }
  }
  if (firstMismatch === -1 && submittedLines.length === expected.length) {
    return buildTestOutput(puzzle, 'AC', undefined, 14, `Clean order! ${puzzle.complexity}.`);
  }
  const failTest = Math.min(puzzle.tests.length - 1, Math.max(0, firstMismatch));
  return buildTestOutput(puzzle, 'WA', failTest, 19, `Line ${firstMismatch + 1} is out of order — check the loop/invariant.`);
}

function buildTestOutput(
  puzzle: AlgoPuzzle,
  verdict: JudgeVerdictTag,
  failTestIndex: number | undefined,
  runtimeMs: number,
  note: string,
): AlgoTestRunOutput {
  const results = puzzle.tests.map((t, idx) => {
    if (verdict === 'AC') return { name: t.name, status: 'OK' as const };
    if (failTestIndex !== undefined && idx === failTestIndex) return { name: t.name, status: verdict };
    if (failTestIndex !== undefined && idx > failTestIndex) return { name: t.name, status: verdict === 'TLE' ? 'TLE' as const : 'WA' as const };
    return { name: t.name, status: 'OK' as const };
  });
  return { verdict, runtimeMs, note, results };
}

export interface MlAttemptInput {
  lr: number; // 1..100
  depth: number; // 1..12
  dropout: number; // 0..70
  epochs: number; // 5..60
}

export interface MlAttemptResult {
  accuracy: number; // 0.35..0.97
  trainLoss: number[];
  valLoss: number[];
  diagnosis: 'good' | 'overfit' | 'underfit' | 'unstable';
  feedback: string;
  hitTarget: boolean;
}

export function evaluateMlAttempt(cfg: MlConfig, input: MlAttemptInput): MlAttemptResult {
  const lrDiff = (input.lr - cfg.sweetLr) / 42;
  const depthDiff = (input.depth - cfg.sweetDepth) / 6;
  const dropDiff = (input.dropout - cfg.sweetDropout) / 36;
  const epochDiff = (input.epochs - cfg.sweetEpochs) / 32;

  const dist2 = lrDiff * lrDiff * 1.15 + depthDiff * depthDiff + dropDiff * dropDiff * 0.9 + epochDiff * epochDiff * 0.85;
  const rawAcc = 0.94 - Math.min(0.55, dist2 * 0.24);
  const accuracy = Math.round(Math.max(0.35, Math.min(0.96, rawAcc)) * 100) / 100;

  const isUnstable = input.lr > cfg.sweetLr + 32;
  const isOverfit = !isUnstable && (input.depth > cfg.sweetDepth + 3 || input.dropout < cfg.sweetDropout - 18 || input.epochs > cfg.sweetEpochs + 18);
  const isUnderfit = !isUnstable && !isOverfit && (input.depth < cfg.sweetDepth - 2 || input.epochs < cfg.sweetEpochs - 14 || input.dropout > cfg.sweetDropout + 22);

  let diagnosis: MlAttemptResult['diagnosis'] = 'good';
  let feedback = 'Curves converged cleanly inside the sweet spot!';
  if (isUnstable) {
    diagnosis = 'unstable';
    feedback = 'Learning rate exploded! Lower LR to stop loss bouncing.';
  } else if (isOverfit) {
    diagnosis = 'overfit';
    feedback = 'Overfitting! Train loss plunged while val loss climbed. Raise dropout or cut depth/epochs.';
  } else if (isUnderfit) {
    diagnosis = 'underfit';
    feedback = 'Underfitting! Model lacks signal. Raise depth/epochs or ease dropout.';
  } else if (accuracy < cfg.targetAcc) {
    feedback = 'Close! Nudge learning rate or dropout slightly to cross the target.';
  }

  const steps = 10;
  const trainLoss: number[] = [];
  const valLoss: number[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const baseTrain = Math.max(0.08, 1.35 * Math.exp(-t * (isUnderfit ? 1.1 : 2.6)) + (isUnstable ? (i % 2 === 0 ? 0.45 : -0.1) : 0));
    const overfitRise = isOverfit ? Math.pow(t, 2) * 0.65 : 0;
    const baseVal = Math.max(0.14, baseTrain + (1 - accuracy) * 0.7 + overfitRise + (isUnstable ? 0.5 : 0));
    trainLoss.push(Math.round(baseTrain * 100) / 100);
    valLoss.push(Math.round(baseVal * 100) / 100);
  }

  return {
    accuracy,
    trainLoss,
    valLoss,
    diagnosis,
    feedback,
    hitTarget: accuracy >= cfg.targetAcc,
  };
}

export function evaluateDesignSnap(
  layout: DesignLayout,
  placements: Record<string, { x: number; y: number }>,
  tolerance = 14,
): { snappedCount: number; total: number; accuracy: number } {
  let snappedCount = 0;
  for (const block of layout.blocks) {
    const p = placements[block.id];
    if (!p) continue;
    const dx = Math.abs(p.x - block.targetX);
    const dy = Math.abs(p.y - block.targetY);
    if (dx <= tolerance && dy <= tolerance) snappedCount += 1;
  }
  const total = layout.blocks.length;
  return { snappedCount, total, accuracy: total > 0 ? snappedCount / total : 1 };
}

export function isDeployUnlocked(teamProgressRatio: number, unfixedBugs: number): { unlocked: boolean; reason: string } {
  if (teamProgressRatio < CREW_BALANCE.tasks.deployUnlockProgress) {
    return { unlocked: false, reason: `Need ${Math.round(CREW_BALANCE.tasks.deployUnlockProgress * 100)}% team task bar first.` };
  }
  if (unfixedBugs > CREW_BALANCE.tasks.deployMaxBugs) {
    return { unlocked: false, reason: `Too many bugs (${unfixedBugs}). Keep < 4 bugs to deploy.` };
  }
  return { unlocked: true, reason: 'Ready to deploy!' };
}
