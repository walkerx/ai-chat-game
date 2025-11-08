import { z } from 'zod';
import { PromptTemplate } from '../types';
import { GAME, SESSION, AI } from '../constants';

// 响应数据验证Schema
const FantasyAdventureResponse = z.object({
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

// 奇幻冒险模板
export const fantasyAdventureTemplate: PromptTemplate = {
  id: 'fantasy-adventure',
  version: '1.0.0',
  layers: {
    base: {
      id: 'base-rpg',
      description: '基础RPG游戏规则',
      rules: [
        '玩家可以移动、探索、战斗、交谈、收集物品',
        '生命值降至0时游戏失败',
        '玩家行动会影响NPC态度和游戏世界',
        '某些选择需要特定条件（如物品、属性）',
        '保持游戏世界的一致性和逻辑性',
      ],
      coreMechanics: [
        {
          name: '回合制系统',
          description: '玩家行动 → AI响应 → 新场景',
        },
        {
          name: '状态追踪',
          description: '生命值、属性、背包、位置',
        },
        {
          name: '选择分支',
          description: '每个场景提供2-4个有意义的选择',
        },
        {
          name: '进度累积',
          description: '玩家的选择会影响后续剧情',
        },
      ],
    },
    genre: {
      id: 'fantasy-adventure',
      name: '奇幻冒险',
      description: '剑与魔法的奇幻世界，玩家扮演冒险者探索世界、完成任务',
      gameLoop: '探索场景 → 做出选择 → 获得反馈 → 推进剧情 → 发现新场景',
      victoryConditions: [
        '完成主要任务线',
        '达到特定成就',
        '探索所有重要区域',
      ],
      failureConditions: [
        '生命值降至0',
        '做出无法挽回的错误选择',
      ],
      specialMechanics: [
        '属性系统：力量、敏捷、智力、魅力',
        '物品收集：武器、装备、道具、线索',
        'NPC关系：友好、中性、敌对',
        '魔法系统：玩家可以使用基础魔法',
      ],
    },
    world: {
      id: 'fantasy-medieval',
      name: '中世纪奇幻大陆',
      description: '一个充满魔法与冒险的奇幻世界，有着悠久的历史和神秘的传说。骑士、法师、精灵、矮人共同生活在这片大陆上。',
      locations: [
        '新手村：宁静的起始之地',
        '黑森林：充满危险和秘密的黑暗森林',
        '龙穴：传说中的巨龙巢穴',
        '魔法学院：学习魔法的圣地',
        '矮人王国：地下的繁华城市',
        '精灵森林：优雅而神秘的精灵领地',
        '古代遗迹：埋藏着强大魔法的地方',
      ],
      characters: [
        {
          id: 'mentor',
          name: '智慧导师',
          description: '一位年长的法师，指导新手冒险者',
          relationship: 'unknown',
        },
        {
          id: 'blacksmith',
          name: '铁匠',
          description: '制作和修理武器装备的工匠',
          relationship: 'unknown',
        },
        {
          id: 'merchant',
          name: '商人',
          description: '出售各种稀有物品的行商',
          relationship: 'unknown',
        },
      ],
      themes: ['冒险', '友情', '勇气', '智慧', '成长'],
      atmosphere: '史诗般的奇幻冒险，充满希望和无限可能',
    },
    instance: {
      playerName: '冒险者',
      startingLocation: '新手村',
      initialStats: {
        strength: GAME.DEFAULT_STRENGTH,
        agility: GAME.DEFAULT_AGILITY,
        intelligence: GAME.DEFAULT_INTELLIGENCE,
        charisma: GAME.DEFAULT_CHARISMA,
        health: GAME.DEFAULT_HEALTH,
        mana: GAME.DEFAULT_MANA,
      },
      initialItems: ['新手长剑', '基础法杖', '治疗药水'],
      narrativeStyle: 'dramatic',
    },
  },
  responseSchema: FantasyAdventureResponse,
  aiParameters: {
    model: 'deepseek-v3-1-250821',
    temperature: AI.DEFAULT_TEMPERATURE,
    maxTokens: AI.DEFAULT_MAX_TOKENS,
    topP: AI.DEFAULT_TOP_P,
  },
};
