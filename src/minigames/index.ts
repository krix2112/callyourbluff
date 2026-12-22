import type { DeskType } from '../content/roster';
import { AlgoMinigame } from './AlgoMinigame';
import { ApiMinigame } from './ApiMinigame';
import { AssistMinigame } from './AssistMinigame';
import { DebugMinigame } from './DebugMinigame';
import { DeployMinigame } from './DeployMinigame';
import { DesignMinigame } from './DesignMinigame';
import { MlMinigame } from './MlMinigame';
import { PitchMinigame } from './PitchMinigame';
import type { MinigameRunner } from './types';

export function createMinigameRunner(kind: DeskType | 'assist'): MinigameRunner {
  switch (kind) {
    case 'debug': return new DebugMinigame();
    case 'algo': return new AlgoMinigame();
    case 'ml': return new MlMinigame();
    case 'api': return new ApiMinigame();
    case 'design': return new DesignMinigame();
    case 'deploy': return new DeployMinigame();
    case 'pitch': return new PitchMinigame();
    case 'assist': return new AssistMinigame();
  }
}
