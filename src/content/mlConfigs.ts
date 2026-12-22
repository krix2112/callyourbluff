import type { TaskDifficulty } from '../systems/Scoring';

export interface MlConfig {
  id: string;
  title: string;
  dataset: string;
  difficulty: TaskDifficulty;
  sweetLr: number; // 1..100 slider scale (maps to log lr)
  sweetDepth: number; // 1..12
  sweetDropout: number; // 0..70 (%)
  sweetEpochs: number; // 5..60
  targetAcc: number; // 0.72..0.93
  hint: string;
}

export const ML_CONFIGS: readonly MlConfig[] = [
  { id: 'ml-1', title: 'Bottle Classifier', dataset: 'Lost & Found Photos', difficulty: 'easy', sweetLr: 46, sweetDepth: 5, sweetDropout: 25, sweetEpochs: 28, targetAcc: 0.80, hint: 'Moderate depth and light dropout avoid memorizing shadows.' },
  { id: 'ml-2', title: 'Mandi Price Net', dataset: 'Regional Crop Prices', difficulty: 'easy', sweetLr: 38, sweetDepth: 4, sweetDropout: 15, sweetEpochs: 34, targetAcc: 0.81, hint: 'Tabular data prefers lower depth and steady learning rate.' },
  { id: 'ml-3', title: 'Stress Tone Ranker', dataset: 'Student Check-Ins', difficulty: 'medium', sweetLr: 32, sweetDepth: 6, sweetDropout: 35, sweetEpochs: 24, targetAcc: 0.83, hint: 'Noisy text benefits from stronger dropout.' },
  { id: 'ml-4', title: 'Wash Cycle Timer', dataset: 'Hostel Sensor Logs', difficulty: 'easy', sweetLr: 52, sweetDepth: 3, sweetDropout: 10, sweetEpochs: 22, targetAcc: 0.79, hint: 'Simple curve — shallow tree fits quickly!' },
  { id: 'ml-5', title: 'Shuttle Load Forecaster', dataset: 'Campus Tap-Ins', difficulty: 'medium', sweetLr: 42, sweetDepth: 7, sweetDropout: 20, sweetEpochs: 36, targetAcc: 0.84, hint: 'Needs extra capacity plus more epochs for peak hours.' },
  { id: 'ml-6', title: 'Freshness Vision', dataset: 'Fridge Expiry Pics', difficulty: 'hard', sweetLr: 28, sweetDepth: 9, sweetDropout: 40, sweetEpochs: 44, targetAcc: 0.86, hint: 'Deep model needs careful lr + heavy dropout.' },
  { id: 'ml-7', title: 'Hand Sign Keypoints', dataset: 'Gesture Landmarks', difficulty: 'medium', sweetLr: 44, sweetDepth: 6, sweetDropout: 28, sweetEpochs: 32, targetAcc: 0.84, hint: 'Balanced depth keeps fast hand transitions crisp.' },
  { id: 'ml-8', title: 'Drain Flood Detector', dataset: 'Rain Street Cams', difficulty: 'hard', sweetLr: 30, sweetDepth: 8, sweetDropout: 38, sweetEpochs: 40, targetAcc: 0.86, hint: 'Avoid huge lr spikes on glare reflections.' },
  { id: 'ml-9', title: 'Library Noise Model', dataset: 'Audio Spectrograms', difficulty: 'medium', sweetLr: 40, sweetDepth: 5, sweetDropout: 30, sweetEpochs: 30, targetAcc: 0.82, hint: 'Mid lr with 30% dropout tames coughing bursts.' },
  { id: 'ml-10', title: 'Donor Urgency Rank', dataset: 'Clinic Requests', difficulty: 'hard', sweetLr: 24, sweetDepth: 7, sweetDropout: 42, sweetEpochs: 46, targetAcc: 0.87, hint: 'Small dataset — slow learning and strong regularization.' },
  { id: 'ml-11', title: 'Book Match Embed', dataset: 'Syllabus Graph', difficulty: 'easy', sweetLr: 55, sweetDepth: 4, sweetDropout: 18, sweetEpochs: 26, targetAcc: 0.80, hint: 'Clean text pairs converge fast.' },
  { id: 'ml-12', title: 'Meal Demand Net', dataset: 'Hostel RSVP History', difficulty: 'medium', sweetLr: 36, sweetDepth: 5, sweetDropout: 22, sweetEpochs: 38, targetAcc: 0.83, hint: 'Weekend spikes need extra epochs without overfitting.' },
];
