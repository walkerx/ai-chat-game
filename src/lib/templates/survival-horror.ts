import { z } from 'zod';
import { PromptTemplate } from '../types';
import { GAME, SESSION, AI } from '../constants';

const SurvivalHorrorResponse = z.object({
  description: z.string().min(GAME.DESCRIPTION_MIN_LENGTH).max(GAME.DESCRIPTION_MAX_LENGTH),
  choices: z.array(z.object({
    text: z.string().min(1),
    consequence: z.string().min(1),
    requires: z.record(z.any()).optional(),
  })).min(GAME.CHOICES_MIN_COUNT).max(GAME.CHOICES_MAX_COUNT).transform(choices => choices.map(c => ({ ...c, id: Math.random().toString(36).substring(2, 2 + SESSION.SESSION_ID_LENGTH) }))),
  scene: z.string(),
  status: z.enum(['active', 'completed', 'failed']),
  message: z.string().optional(),
});

// 生存恐怖模板
export const survivalHorrorTemplate: PromptTemplate = {
  id: 'survival-horror',
  version: '1.0.0',
  layers: {
    base: {
      id: 'base-horror',
      description: '生存恐怖游戏规则',
      rules: [
        '玩家在恐怖环境中生存，寻找逃脱方法',
        '理智值会因恐怖事件而下降，降至0会发疯',
        '资源稀缺，合理管理物品和体力',
        '某些区域存在危险，需要谨慎探索',
        '保持冷静，恐慌会导致错误决定',
      ],
      coreMechanics: [
        {
          name: '理智系统',
          description: '监视玩家的心理健康',
        },
        {
          name: '资源管理',
          description: '食物、水、医疗用品有限',
        },
        {
          name: '恐惧氛围',
          description: '逐步增加的紧张感',
        },
        {
          name: '生存挑战',
          description: '面对超自然威胁',
        },
      ],
    },
    genre: {
      id: 'survival-horror',
      name: '生存恐怖',
      description: '在恐怖环境中生存，寻找逃脱之路',
      gameLoop: '探索区域 → 管理资源 → 面对威胁 → 寻找线索 → 推进剧情',
      victoryConditions: [
        '成功逃脱恐怖环境',
        '解开谜题获得自由',
        '生存到天亮',
      ],
      failureConditions: [
        '理智值降至0（发疯）',
        '生命值降至0（死亡）',
        '被恐怖存在捕获',
      ],
      specialMechanics: [
        '理智值系统：0-100，越低越容易做出错误决定',
        '资源稀缺：食物、水、电池、医疗用品',
        '随机事件：不可预测的恐怖事件',
        '心理暗示：恐怖氛围影响玩家判断',
      ],
    },
    world: {
      id: 'abandoned-location',
      name: '废弃精神病院',
      description: '一座废弃多年的精神病院传闻有鬼魂出没。墙壁上残留着奇怪的涂鸦，地板发出诡异的吱嘎声。',
      locations: [
        '入口大厅：开始的相对安全区域',
        '病房：可能找到线索和物品',
        '地下室：最危险但可能有重要物品',
        '医生办公室：可能有钥匙和文件',
        '电机房：恢复电力供应',
        '天台：可能的逃脱路线',
      ],
      characters: [
        {
          id: 'ghost',
          name: '神秘幽灵',
          description: '传说中的恐怖存在',
          relationship: 'unknown',
        },
        {
          id: 'patient',
          name: '疯狂患者',
          description: '被困的另一个受害者',
          relationship: 'unknown',
        },
        {
          id: 'shadow',
          name: '黑暗影子',
          description: '在角落中观察的存在',
          relationship: 'unknown',
        },
      ],
      themes: ['恐惧', '生存', '疯狂', '绝望', '逃脱'],
      atmosphere: '压抑恐怖的氛围，令人窒息的不安感',
    },
    instance: {
      playerName: '幸存者',
      startingLocation: '入口大厅',
      initialStats: {
        health: GAME.DEFAULT_HEALTH,
        sanity: GAME.DEFAULT_SANITY,
        stamina: GAME.DEFAULT_STAMINA,
        fear: 0,
      },
      initialItems: ['手电筒', '钥匙卡', '绷带'],
      narrativeStyle: 'dramatic',
    },
  },
  responseSchema: SurvivalHorrorResponse,
  aiParameters: {
    model: 'deepseek-v3-1-250821',
    temperature: 0.9, // Keep horror-specific temperature
    maxTokens: AI.DEFAULT_MAX_TOKENS,
    topP: AI.DEFAULT_TOP_P,
  },
};
