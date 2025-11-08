import { z } from 'zod';

// === Core Game Types ===

export interface PlayerState {
  id: string;
  name: string;
  stats: Record<string, number>;
  inventory: string[];
  location: string;
  health: number;
  maxHealth: number;
}

export interface NPCState {
  id: string;
  name: string;
  description: string;
  dialogue: string;
  relationship?: number;
}

export interface GameChoice {
  id?: string;
  text: string;
  consequence: string;
  requires?: Record<string, any>;
}

export interface GameResponse {
  description: string;
  choices: GameChoice[];
  npcs?: NPCState[];
  scene: string;
  status: 'active' | 'completed' | 'failed';
  message?: string;
}

export interface GameMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

// === Template System Types ===

export interface BaseRules {
  id: string;
  description: string;
  rules: string[];
  coreMechanics?: Array<{
    name: string;
    description: string;
    details?: string[];
  }>;
}

export interface GenreRules {
  id: string;
  name: string;
  description: string;
  gameLoop: string;
  victoryConditions: string[];
  failureConditions: string[];
  specialMechanics: string[];
  tone?: string;
  pacing?: string;
  complexity?: '简单' | '中等' | '复杂';
  targetAudience?: string;
  themes?: string[];
}

export interface WorldSetting {
  id: string;
  name: string;
  description: string;
  locations: string[];
  locationDetails?: Array<{
    name: string;
    description: string;
    features?: string[];
    npcs?: string[];
    items?: string[];
    exits?: string[];
    danger?: string;
    secrets?: string[];
  }>;
  characters: Array<{
    id: string;
    name: string;
    title?: string;
    description: string;
    relationship?: string;
    location?: string;
    traits?: string[];
    background?: string;
    dialogue?: string;
    goals?: string[];
  }>;
  themes: string[];
  atmosphere: string;
  factions?: Array<{
    name: string;
    description: string;
    goals?: string[];
  }>;
  rules?: string[];
}

export interface InstanceConfig {
  playerName: string;
  startingLocation: string;
  initialStats: Record<string, number>;
  initialItems: string[];
  customRules?: string[];
  narrativeStyle: 'serious' | 'casual' | 'dramatic' | 'humorous';
}

export interface PromptTemplate {
  id: string;
  version: string;
  layers: {
    base: BaseRules;
    genre: GenreRules;
    world: WorldSetting;
    instance: InstanceConfig;
  };
  responseSchema: z.ZodType<GameResponse>;
  aiParameters: {
    model: string;
    temperature: number;
    maxTokens: number;
    topP?: number;
  };
}

// === Session Types ===

export interface GameSession {
  id: string;
  userId: string;
  templateId: string;
  status: 'active' | 'paused' | 'completed' | 'failed';
  state: {
    player: PlayerState;
    npcs: Record<string, NPCState>;
    world: Record<string, any>;
    turnCount: number;
    currentLocation?: {
      name: string;
      description: string;
      npcs?: Array<{
        name: string;
        description: string;
      }>;
      items?: string[];
      exits?: string[];
    };
  };
  history: GameMessage[];
  metadata: {
    createdAt: Date;
    lastActiveAt: Date;
    tokensUsed: number;
    totalTurns: number;
  };
  aiProvider: 'openai' | 'anthropic';
  // CCV3 特定数据
  ccv3Data?: {
    card: any;
    systemPrompt: string;
  };
}

// === Game Context for AI ===

export interface GameContext {
  template: PromptTemplate;
  session: GameSession;
  currentInput?: string;
  compressedHistory: GameMessage[];
}

// === API Types ===

export interface CreateSessionRequest {
  templateId: string;
  playerName: string;
  customSettings?: Partial<InstanceConfig>;
}

export interface ProcessTurnRequest {
  sessionId: string;
  input: string;
}

export interface SaveGameRequest {
  sessionId: string;
  saveName?: string;
}

export interface ListSessionsRequest {
  userId: string;
  status?: 'active' | 'paused' | 'completed';
}
