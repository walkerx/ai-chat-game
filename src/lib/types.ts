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
    lorebookInjectionCount?: number; // Track total lorebook injections
  };
  aiProvider: 'openai' | 'anthropic';
  ccv3Data?: {
    card: CCV3CharacterCard;
    adapter: any;
  };
  lorebookContext?: {
    availableEntries: LorebookEntry[];
    activeEntries: LorebookEntry[];
    matchedKeys: string[];
    matchedEntries: Array<{
      entry: LorebookEntry;
      matchedKey: string;
      relevanceScore: number;
    }>;
    activationCount: number;
    lastActivatedAt: Date | null;
    activatedEntryIds?: Set<string>;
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

// === CCV3 Character Chat Types ===

export interface LorebookEntry {
  keys: string[];
  content: string;
  extensions?: Record<string, any>;
  enabled: boolean;
  insertion_order: number;
  use_regex: boolean;
  constant: boolean;
}

export interface Asset {
  type: 'icon' | 'image' | 'audio';
  uri: string;
  name: string;
  ext: string;
}

export interface CCV3CharacterCard {
  spec: string; // "chara_card_v3"
  spec_version: string; // "3.0"
  data: {
    name: string;
    description?: string;
    tags: string[];
    creator?: string;
    character_version?: string;
    mes_example?: string;
    extensions?: Record<string, any>;
    system_prompt: string;
    post_history_instructions?: string;
    first_mes: string;
    alternate_greetings?: string[];
    personality: string;
    scenario?: string;
    creator_notes?: string;
    character_book?: {
      name: string;
      description?: string;
      scan_depth: number;
      token_budget: number;
      recursive_scanning: boolean;
      extensions?: Record<string, any>;
      entries: LorebookEntry[];
    };
    assets: Asset[];
    nickname?: string;
    creator_notes_multilingual?: Record<string, string>;
    source?: string[];
    group_only_greetings?: string[];
    creation_date?: number;
    modification_date?: number;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    lorebookReferences?: string[];
    tokenCount?: number;
    isSummary?: boolean;
    lorebookActivated?: number; // Number of lorebook entries activated for this message
  };
}

export interface LorebookContext {
  availableEntries: LorebookEntry[];
  activeEntries: Array<{
    entry: LorebookEntry;
    activationCount: number;
    lastActivated: Date;
  }>;
  matchedKeys: Set<string>;
  maxEntries: number;
  tokenBudget: number;
}

export interface CCV3ChatSession {
  id: string;
  userId: string;
  characterId: string;
  status: 'active' | 'paused' | 'completed' | 'failed';
  createdAt: Date;
  lastActiveAt: Date;

  // CCV3-specific state
  character: {
    name: string;
    personality: string;
    system_prompt: string;
    scenario: string;
    lorebook: LorebookEntry[];
  };

  conversation: {
    messages: ChatMessage[];
    context: {
      compressedHistory: string;
      activeLorebookKeys: string[];
      lorebookInjectionCount: number;
    };
  };

  metadata: {
    totalMessages: number;
    tokenUsage: number;
    firstGreetingSent: boolean;
  };
}

// === CCV3 API Request/Response Types ===

export interface CreateCCV3SessionRequest {
  characterId: string;
  playerName: string;
  userId?: string;
  initialMessage?: string;
}

export interface SendMessageRequest {
  sessionId: string;
  message: string;
}

export interface SendMessageResponse {
  success: boolean;
  response: {
    message: ChatMessage;
    status: 'active' | 'completed' | 'failed';
    metadata: {
      lorebookActivated?: string[];
      tokensUsed: number;
    };
  };
}

export interface CharacterSummary {
  id: string;
  name: string;
  description: string;
  tags: string[];
  filePath: string;
}

export interface SessionSummary {
  id: string;
  characterName: string;
  status: string;
  lastMessage?: string;
  lastActiveAt: string;
  totalMessages: number;
}
