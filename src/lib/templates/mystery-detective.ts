import { z } from 'zod';
import { PromptTemplate } from '../types';
import { GAME, SESSION, AI } from '../constants';

const MysteryDetectiveResponse = z.object({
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

// 推理解谜模板
export const mysteryDetectiveTemplate: PromptTemplate = {
  id: 'mystery-detective',
  version: '1.0.0',
  layers: {
    base: {
      id: 'base-detective',
      description: '推理解谜游戏规则',
      rules: [
        '玩家是侦探，通过调查、询问、推理解决案件',
        '仔细观察细节，收集线索和证据',
        '询问嫌疑人时要注意他们的言行和表情',
        '不要被假线索误导',
        '最终的推理必须基于收集到的证据',
      ],
      coreMechanics: [
        {
          name: '线索收集',
          description: '逐步发现案件的各个线索',
        },
        {
          name: '证据分析',
          description: '分析线索之间的关联',
        },
        {
          name: '嫌疑人询问',
          description: '获取不在场证明和动机',
        },
        {
          name: '推理验证',
          description: '验证你的推理是否正确',
        },
      ],
    },
    genre: {
      id: 'mystery-detective',
      name: '推理解谜',
      description: '扮演侦探，通过调查、询问、推理解开谜团',
      gameLoop: '调查现场 → 收集线索 → 询问嫌疑人 → 分析证据 → 做出推理',
      victoryConditions: [
        '找出真凶并陈述正确的推理',
        '收集到决定性证据',
        '解开所有谜题',
      ],
      failureConditions: [
        '做出错误推理并指责无辜者',
        '错过关键线索导致案件无法解决',
        '时间耗尽（如果有时限）',
      ],
      specialMechanics: [
        '线索系统：隐藏线索需要仔细观察才能发现',
        '嫌疑人系统：每个人都有自己的故事和动机',
        '证据链：证据之间有逻辑关联',
        '推理评分：基于证据完整性的推理准确性',
      ],
    },
    world: {
      id: 'noir-city',
      name: ' Noir风格城市',
      description: '一个充满谜团的现代都市，霓虹灯闪烁，阴影中隐藏着秘密。每个人都有不可告人的秘密。',
      locations: [
        '犯罪现场：案件发生的地点',
        '警察局：调查总部',
        '嫌疑人住所：关键人物的住所',
        '酒吧：消息和流言的集散地',
        '图书馆：研究资料的地方',
        '废弃工厂：可能的藏匿点',
      ],
      characters: [
        {
          id: 'victim',
          name: '受害者',
          description: '案件的中心人物',
          relationship: 'unknown',
        },
        {
          id: 'suspect1',
          name: '嫌疑人A',
          description: '与受害者有关联的人',
          relationship: 'unknown',
        },
        {
          id: 'suspect2',
          name: '嫌疑人B',
          description: '有动机和机会的人',
          relationship: 'unknown',
        },
        {
          id: 'witness',
          name: '目击者',
          description: '可能看到关键信息的人',
          relationship: 'unknown',
        },
      ],
      themes: ['悬疑', '推理', '真相', '正义', '人心'],
      atmosphere: '神秘紧张的推理氛围，细节决定成败',
    },
    instance: {
      playerName: '侦探',
      startingLocation: '犯罪现场',
      initialStats: {
        observation: GAME.DEFAULT_OBSERVATION,
        logic: GAME.DEFAULT_LOGIC,
        intuition: GAME.DEFAULT_INTUITION,
        persuasion: GAME.DEFAULT_PERSUASION,
        evidence: 0,
        clues: 0,
      },
      initialItems: ['笔记本', '放大镜', '录音笔'],
      narrativeStyle: 'serious',
    },
  },
  responseSchema: MysteryDetectiveResponse,
  aiParameters: {
    model: 'deepseek-v3-1-250821',
    temperature: 0.6, // Keep mystery-specific temperature
    maxTokens: AI.DEFAULT_MAX_TOKENS,
    topP: 0.8, // Keep mystery-specific topP
  },
};
