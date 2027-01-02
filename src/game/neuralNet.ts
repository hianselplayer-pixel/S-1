/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TrainingIntensity = 'low' | 'medium' | 'high';

export interface NeuralConfig {
  autoPilotOnStart: boolean;
  trainingEnabled: boolean;
  intensity: TrainingIntensity;
  aggression: number; // 0.5 ~ 2.0
  dodgeBias: number;  // 0.5 ~ 2.0
}

export interface GlobalNeuralSnapshot {
  generation: number;
  bestFitness: number;
  totalEpisodes: number;
  contributors: number;
  weights: number[];
  updatedAt: string;
}

export const NN_ARCH = [12, 16, 8, 4] as const;

export const NN_INPUT_LABELS = [
  '敵X', '敵Y', '敵距',
  '彈X', '彈Y', '彈距',
  '球X', '球Y',
  '血量', '護盾', '航向C', '航向S',
];

export const NN_OUTPUT_LABELS = ['轉向', '衝刺', '開火', '打牌'];

const LOCAL_STORAGE_KEY = 'astral_serpent_global_nn_v1';
const CONFIG_STORAGE_KEY = 'astral_serpent_nn_config_v1';

export const DEFAULT_NEURAL_CONFIG: NeuralConfig = {
  autoPilotOnStart: false,
  trainingEnabled: true,
  intensity: 'medium',
  aggression: 1.0,
  dodgeBias: 1.15,
};

export function totalWeightCount(): number {
  let n = 0;
  for (let l = 0; l < NN_ARCH.length - 1; l++) {
    n += NN_ARCH[l] * NN_ARCH[l + 1] + NN_ARCH[l + 1];
  }
  return n; // 12*16+16 + 16*8+8 + 8*4+4 = 380 floats
}

function createSmartSeedWeights(): number[] {
  const len = totalWeightCount();
  const w = new Array<number>(len);
  let seed = 133742;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };
  for (let i = 0; i < len; i++) {
    w[i] = Number((rand() * 0.42).toFixed(4));
  }
  return w;
}

export function loadNeuralConfig(): NeuralConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_NEURAL_CONFIG, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_NEURAL_CONFIG };
}

export function saveNeuralConfig(cfg: NeuralConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export class SerpentNeuralNet {
  public generation: number = 1;
  public bestFitness: number = 0;
  public totalEpisodes: number = 0;
  public contributors: number = 1;
  public weights: number[];
  public bestWeights: number[];
  public fitnessHistory: number[] = [18, 24, 21, 32, 38, 35, 46];
  public bestHistory: number[] = [18, 24, 24, 32, 38, 38, 46];
  public lastActivations: number[][] = [
    new Array(12).fill(0),
    new Array(16).fill(0),
    new Array(8).fill(0),
    new Array(4).fill(0),
  ];

  constructor() {
    this.weights = createSmartSeedWeights();
    this.bestWeights = [...this.weights];
    this.loadLocal();
  }

  public loadLocal(): void {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Partial<GlobalNeuralSnapshot>;
      if (Array.isArray(data.weights) && data.weights.length === totalWeightCount()) {
        this.weights = data.weights.map((v) => (Number.isFinite(v) ? v : 0));
        this.bestWeights = [...this.weights];
        this.generation = Math.max(1, Number(data.generation) || 1);
        this.bestFitness = Math.max(0, Number(data.bestFitness) || 0);
        this.totalEpisodes = Math.max(0, Number(data.totalEpisodes) || 0);
        this.contributors = Math.max(1, Number(data.contributors) || 1);
        if (Array.isArray((data as any).fitnessHistory) && (data as any).fitnessHistory.length >= 2) {
          this.fitnessHistory = (data as any).fitnessHistory.slice(-40);
        }
        if (Array.isArray((data as any).bestHistory) && (data as any).bestHistory.length >= 2) {
          this.bestHistory = (data as any).bestHistory.slice(-40);
        }
      }
    } catch {
      // ignore
    }
  }

  public saveLocal(): void {
    try {
      localStorage.setItem(
        LOCAL_STORAGE_KEY,
        JSON.stringify({
          ...this.exportSnapshot(),
          fitnessHistory: this.fitnessHistory.slice(-40),
          bestHistory: this.bestHistory.slice(-40),
        })
      );
    } catch {
      // ignore
    }
  }

  public exportSnapshot(): GlobalNeuralSnapshot {
    return {
      generation: Math.round(this.generation),
      bestFitness: Math.round(this.bestFitness * 10) / 10,
      totalEpisodes: Math.round(this.totalEpisodes),
      contributors: Math.round(this.contributors),
      weights: this.bestWeights.map((v) => Math.round(v * 1000) / 1000),
      updatedAt: new Date().toISOString(),
    };
  }

  public mergeGlobal(remote: GlobalNeuralSnapshot | null): boolean {
    if (!remote || !Array.isArray(remote.weights) || remote.weights.length !== totalWeightCount()) {
      return false;
    }
    if (remote.bestFitness > this.bestFitness || remote.generation > this.generation) {
      // Smoothly adopt global collective intelligence!
      if (remote.bestFitness >= this.bestFitness) {
        this.bestWeights = remote.weights.map((v) => (Number.isFinite(v) ? v : 0));
        this.weights = [...this.bestWeights];
        this.bestFitness = remote.bestFitness;
      } else {
        // Blend 35% global weights into local best
        for (let i = 0; i < this.bestWeights.length; i++) {
          this.bestWeights[i] = this.bestWeights[i] * 0.65 + (remote.weights[i] || 0) * 0.35;
        }
        this.weights = [...this.bestWeights];
      }
      this.generation = Math.max(this.generation, remote.generation);
      this.totalEpisodes = Math.max(this.totalEpisodes, remote.totalEpisodes);
      this.contributors = Math.max(this.contributors, remote.contributors);
      this.saveLocal();
      return true;
    }
    return false;
  }

  public forward(inputs: number[]): { turnDelta: number; dashProb: number; fireProb: number; cardProb: number } {
    const a0 = new Array<number>(12);
    for (let i = 0; i < 12; i++) a0[i] = Math.max(-1, Math.min(1, inputs[i] || 0));

    let ptr = 0;
    const layers: number[][] = [a0];
    for (let l = 0; l < NN_ARCH.length - 1; l++) {
      const prev = layers[l];
      const nextSize = NN_ARCH[l + 1];
      const next = new Array<number>(nextSize);
      for (let j = 0; j < nextSize; j++) {
        let sum = this.weights[ptr++]; // bias
        for (let i = 0; i < prev.length; i++) {
          sum += prev[i] * this.weights[ptr++];
        }
        next[j] = Math.tanh(sum);
      }
      layers.push(next);
    }

    this.lastActivations = layers;
    const out = layers[layers.length - 1];
    return {
      turnDelta: out[0], // -1..+1
      dashProb: (out[1] + 1) * 0.5, // 0..1
      fireProb: (out[2] + 1) * 0.5, // 0..1
      cardProb: (out[3] + 1) * 0.5, // 0..1
    };
  }

  public mutateWeights(intensity: TrainingIntensity): void {
    const rate = intensity === 'high' ? 0.22 : intensity === 'medium' ? 0.11 : 0.045;
    const prob = intensity === 'high' ? 0.35 : intensity === 'medium' ? 0.20 : 0.10;
    const next = [...this.bestWeights];
    for (let i = 0; i < next.length; i++) {
      if (Math.random() < prob) {
        next[i] = Math.max(-2.5, Math.min(2.5, next[i] + (Math.random() * 2 - 1) * rate));
      }
    }
    this.weights = next;
  }

  public completeEpisode(fitness: number, intensity: TrainingIntensity): boolean {
    this.totalEpisodes += 1;
    let improved = false;
    if (fitness > this.bestFitness) {
      this.bestFitness = fitness;
      this.bestWeights = [...this.weights];
      this.generation += 1;
      improved = true;
    }
    this.fitnessHistory.push(Math.round(fitness * 10) / 10);
    this.bestHistory.push(Math.round(this.bestFitness * 10) / 10);
    if (this.fitnessHistory.length > 40) this.fitnessHistory.shift();
    if (this.bestHistory.length > 40) this.bestHistory.shift();
    this.mutateWeights(intensity);
    this.saveLocal();
    return improved;
  }

  public resetBrain(): void {
    this.weights = createSmartSeedWeights();
    this.bestWeights = [...this.weights];
    this.generation = 1;
    this.bestFitness = 0;
    this.totalEpisodes = 0;
    this.fitnessHistory = [10, 12];
    this.bestHistory = [10, 12];
    this.saveLocal();
  }
}

export const sharedSerpentBrain = new SerpentNeuralNet();
