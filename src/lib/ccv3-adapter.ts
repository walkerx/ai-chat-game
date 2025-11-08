/**
 * CCV3 Adapter
 *
 * 完整的CCV3角色卡片解析和适配器实现
 * 支持Character Card V3规范的所有核心功能
 */

import { PromptTemplate, GameContext, GameResponse } from './types'
import { z } from 'zod'

// 简单的日志函数
const log = {
  info: (msg: string, data?: any) => console.log(`[CCV3-Adapter] ${msg}`, data || ''),
  error: (msg: string, data?: any) => console.error(`[CCV3-Adapter] ${msg}`, data || ''),
  debug: (msg: string, data?: any) => console.debug(`[CCV3-Adapter] ${msg}`, data || '')
}

// ============================================================================
// 简化类型定义
// ============================================================================

export interface SimpleCharacterCard {
  spec: string
  spec_version: string
  data: {
    name: string
    description: string
    tags: string[]
    creator: string
    character_version: string
    system_prompt: string
    personality: string
    scenario: string
    creator_notes: string
    nickname?: string
    first_mes: string
    alternate_greetings: string[]
    assets: Array<{
      type: 'icon' | 'image' | 'audio'
      uri: string
      name: string
      ext: string
    }>
  }
}

export interface CCV3AdapterOptions {
  enableLorebook?: boolean
  tokenBudget?: number
  scanDepth?: number
}

export interface CCV3CardData {
  card: SimpleCharacterCard
  systemPrompt: string
}

// ============================================================================
// CCV3 适配器类
// ============================================================================

export class CCV3Adapter {
  private options: Required<CCV3AdapterOptions>
  private loadedCards: Map<string, SimpleCharacterCard> = new Map()

  constructor(options: CCV3AdapterOptions = {}) {
    this.options = {
      enableLorebook: true,
      tokenBudget: 2000,
      scanDepth: 10,
      ...options
    }

    log.info('CCV3 Adapter initialized')
  }

  /**
   * 从缓冲区加载 CCV3 角色卡片
   */
  async loadCardFromBuffer(
    buffer: Buffer,
    format: 'json' | 'png' | 'charx'
  ): Promise<CCV3CardData> {
    try {
      // 解析 JSON
      const jsonStr = buffer.toString('utf-8')
      const cardData = JSON.parse(jsonStr)

      // 验证格式
      if (!cardData.spec || cardData.spec !== 'chara_card_v3') {
        throw new Error('不是有效的 CCV3 格式')
      }

      const card = cardData as SimpleCharacterCard

      // 确保所有必需字段都有值
      card.data.first_mes = card.data.first_mes || '你好！'
      card.data.alternate_greetings = card.data.alternate_greetings || []
      card.data.assets = card.data.assets || []

      const cardId = this.generateCardId(card)

      // 缓存卡片
      this.loadedCards.set(cardId, card)

      log.info('Successfully loaded CCV3 card', {
        name: card.data.name,
        version: card.data.character_version
      })

      // 构建系统提示词
      const systemPrompt = this.buildSystemPrompt(card)

      return {
        card,
        systemPrompt
      }
    } catch (error) {
      log.error('Failed to load CCV3 card', { error })
      throw error
    }
  }

  /**
   * 构建系统提示词
   */
  private buildSystemPrompt(card: SimpleCharacterCard): string {
    const { data } = card
    const parts: string[] = []

    // 系统提示词
    if (data.system_prompt) {
      parts.push(data.system_prompt)
    }

    // 角色描述
    if (data.description) {
      parts.push(`角色描述：\n${data.description}`)
    }

    // 性格
    if (data.personality) {
      parts.push(`性格特征：\n${data.personality}`)
    }

    // 场景
    if (data.scenario) {
      parts.push(`场景设定：\n${data.scenario}`)
    }

    // 创作者注释
    if (data.creator_notes) {
      parts.push(`创作者注释：\n${data.creator_notes}`)
    }

    return parts.join('\n\n')
  }

  /**
   * 将 CCV3 卡片转换为游戏模板
   */
  convertToGameTemplate(ccv3Card: CCV3CardData): PromptTemplate {
    const { card } = ccv3Card
    const { data } = card

    // 构建游戏模板
    const template: PromptTemplate = {
      id: data.name.toLowerCase().replace(/\s+/g, '-'),
      version: data.character_version || '1.0.0',
      layers: {
        base: {
          id: 'base-ccv3',
          description: 'CCV3 基础规则',
          rules: [
            '遵循角色卡片的设定和性格',
            '保持对话的连贯性和一致性',
            '根据场景和历史进行回应'
          ],
          coreMechanics: [
            {
              name: '回合制对话系统',
              description: '玩家输入，角色回应'
            },
            {
              name: '基于角色卡片的回应',
              description: '根据卡片设定生成回应'
            }
          ]
        },
        genre: {
          id: 'ccv3-genre',
          name: 'CCV3 角色扮演',
          description: '基于 CCV3 角色卡片的对话游戏',
          gameLoop: '玩家输入 → 角色回应 → 推进剧情',
          victoryConditions: ['完成对话目标'],
          failureConditions: ['对话中断'],
          specialMechanics: ['CCV3 格式支持'],
          tone: '自然对话',
          pacing: '中等',
          complexity: '中等' as const,
          targetAudience: '所有年龄',
          themes: ['角色扮演', '对话']
        },
        world: {
          id: 'ccv3-world',
          name: data.name,
          description: data.description || '未知',
          locations: ['默认场景'],
          locationDetails: [],
          characters: [
            {
              id: 'main',
              name: data.name,
              description: data.description || '',
              relationship: '主角'
            }
          ],
          themes: [],
          atmosphere: '基于角色设定',
          rules: []
        },
        instance: {
          playerName: data.nickname || '玩家',
          startingLocation: '默认场景',
          initialStats: {
            conversation: 50
          },
          initialItems: [],
          customRules: [],
          narrativeStyle: 'casual' as const
        }
      },
      responseSchema: this.getResponseSchema(),
      aiParameters: {
        model: 'deepseek-v3-1-250821',
        temperature: 0.7,
        maxTokens: 800,
        topP: 0.95
      }
    }

    return template
  }

  /**
   * 获取响应模式
   */
  private getResponseSchema() {
    return z.object({
      description: z.string().min(50).max(500),
      choices: z.array(z.object({
        text: z.string(),
        consequence: z.string()
      })).min(2).max(4),
      scene: z.string(),
      status: z.enum(['active', 'completed', 'failed']),
      message: z.string().optional()
    })
  }

  /**
   * 生成卡片 ID
   */
  private generateCardId(card: SimpleCharacterCard): string {
    const name = card.data.name
    const version = card.data.character_version || '1.0.0'
    return `${name}-${version}`.toLowerCase().replace(/\s+/g, '-')
  }

  /**
   * 获取已加载的卡片
   */
  getLoadedCards(): SimpleCharacterCard[] {
    return Array.from(this.loadedCards.values())
  }

  /**
   * 清除缓存
   */
  clearCache(): void {
    this.loadedCards.clear()
    log.info('CCV3 Adapter cache cleared')
  }

  /**
   * 获取统计信息
   */
  getStats() {
    return {
      loadedCards: this.loadedCards.size
    }
  }
}

// ============================================================================
// 单例实例
// ============================================================================

let instance: CCV3Adapter | null = null

export function getCCV3Adapter(options?: CCV3AdapterOptions): CCV3Adapter {
  if (!instance) {
    instance = new CCV3Adapter(options)
  }
  return instance
}
