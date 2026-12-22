import type { ExtendedDeskType } from '../content/levels';
import { AlgoMinigame } from './AlgoMinigame';
import { ApiMinigame } from './ApiMinigame';
import { AssistMinigame } from './AssistMinigame';
import { BranchMinigame, PairMinigame } from './BranchAndPair';
import { DebugMinigame } from './DebugMinigame';
import { DeployMinigame } from './DeployMinigame';
import { DesignMinigame } from './DesignMinigame';
import { MlMinigame } from './MlMinigame';
import { BigOMinigame, CircuitMinigame, MergeMinigame, RegexMinigame, SecurityMinigame, SqlMinigame, UnitTestMinigame } from './NewMinigames';
import { PitchMinigame } from './PitchMinigame';
import type { MinigameRunner } from './types';

export function createMinigameRunner(kind: ExtendedDeskType | 'assist'): MinigameRunner {
  switch (kind) {
    case 'debug': return new DebugMinigame();
    case 'algo': return new AlgoMinigame();
    case 'ml': return new MlMinigame();
    case 'api': return new ApiMinigame();
    case 'design': return new DesignMinigame();
    case 'deploy': return new DeployMinigame();
    case 'pitch': return new PitchMinigame();
    case 'regex': return new RegexMinigame();
    case 'sql': return new SqlMinigame();
    case 'merge': return new MergeMinigame();
    case 'bigo': return new BigOMinigame();
    case 'security': return new SecurityMinigame();
    case 'unittest': return new UnitTestMinigame();
    case 'circuit': return new CircuitMinigame();
    case 'branch': return new BranchMinigame();
    case 'pair': return new PairMinigame();
    case 'assist': return new AssistMinigame();
  }
}
