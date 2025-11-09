/**
 * CCV3 Template Engine - Simplified
 * 合并了：engine.ts, filters.ts, cbs-extension.ts, lorebook-integration.ts
 * 保留核心功能但简化设计
 */

import { z } from 'zod';
import { LorebookEntry, MatchingContext, LorebookUpdater, createLorebookUpdater } from './lorebook';
import { ChatMessage } from '@/lib/conversation/types';
import { characterService } from '@/lib/character/service';
import { conversationManager } from '@/lib/conversation';
import { AIProviderFactory } from '@/lib/ai-providers/factory';
import { promptLogger } from '@/lib/logger/prompt-logger';

export interface TemplateConfig {
  name: string;
  description: string;
  content: string;
  variables?: Record<string, any>;
  filters?: Record<string, (value: any) => any>;
}

export class CCV3TemplateEngine {
  private variables = new Map<string, any>();
  private filters = new Map<string, (value: any) => any>();

  constructor() {
    this.registerDefaultFilters();
  }

  private registerDefaultFilters() {
    this.filters.set('upper', (v: any) => v?.toString().toUpperCase());
    this.filters.set('lower', (v: any) => v?.toString().toLowerCase());
    this.filters.set('trim', (v: any) => v?.toString().trim());
    this.filters.set('default', (v: any, d?: any) => v ?? d);
    this.filters.set('json', (v: any) => JSON.stringify(v, null, 2));
    this.filters.set('length', (v: any) => Array.isArray(v) || typeof v === 'string' ? v.length : 0);
    this.filters.set('quote', (v: any) => `"${v?.toString() || ''}"`);
    this.filters.set('br', () => '\n');
    this.filters.set('paragraph', (v: any) => {
      const text = v?.toString() || '';
      return text.split('\n').map((line: string) => line.trim()).filter(Boolean).join('\n\n');
    });
  }

  registerFilter(name: string, fn: (value: any) => any): void {
    this.filters.set(name, fn);
  }

  getFilter(name: string): ((value: any) => any) | undefined {
    return this.filters.get(name);
  }

  setVariable(name: string, value: any): void {
    this.variables.set(name, value);
  }

  getVariable(name: string): any {
    return this.variables.get(name);
  }

  setVariables(vars: Record<string, any>): void {
    for (const [k, v] of Object.entries(vars)) {
      this.setVariable(k, v);
    }
  }

  async render(
    template: string,
    context: Record<string, any> = {},
    lorebookEntries?: LorebookEntry[],
    lorebookContext?: MatchingContext
  ): Promise<string> {
    let output = template;

    // 变量替换：{{ variable }}
    output = output.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, varName) => {
      const value = this.resolveVariable(varName, context);
      return value?.toString() || '';
    });

    // 过滤器应用：{{ variable | filter }}
    output = output.replace(/\{\{\s*([\w.]+)\s*\|([\w\s]+)\s*\}\}/g, (match, varName, filterName) => {
      const value = this.resolveVariable(varName, context);
      const filter = this.filters.get(filterName.trim());
      if (filter) {
        return filter(value)?.toString() || '';
      }
      return value?.toString() || '';
    });

    // 条件语句：{% if condition %}...{% endif %}
    output = await this.processConditions(output, context);

    // 循环：{% for item in list %}...{% endfor %}
    output = await this.processLoops(output, context);

    // Lorebook集成
    if (lorebookEntries && lorebookContext) {
      const lorebookOutput = await this.processLorebook(lorebookEntries, lorebookContext);
      output = output.replace('{{ lorebook }}', lorebookOutput);
    }

    return output;
  }

  private resolveVariable(path: string, context: Record<string, any>): any {
    const parts = path.split('.');
    let value = context;

    for (const part of parts) {
      if (value && typeof value === 'object' && part in value) {
        value = value[part];
      } else {
        return this.variables.get(path);
      }
    }

    return value;
  }

  private async processConditions(template: string, context: Record<string, any>): Promise<string> {
    const ifRegex = /\{%\s*if\s+([\w.]+)\s*%\}([\s\S]*?)\{%\s*endif\s*%\}/g;
    return template.replace(ifRegex, (match, condition, content) => {
      const value = this.resolveVariable(condition, context);
      return value ? content : '';
    });
  }

  private async processLoops(template: string, context: Record<string, any>): Promise<string> {
    const forRegex = /\{%\s*for\s+(\w+)\s+in\s+([\w.]+)\s*%\}([\s\S]*?)\{%\s*endfor\s*%\}/g;
    return template.replace(forRegex, (match, itemName, listPath, content) => {
      const list = this.resolveVariable(listPath, context) || [];
      if (!Array.isArray(list)) return '';

      return list.map((item: any) => {
        let itemContent = content;
        itemContent = itemContent.replace(
          new RegExp(`\\{\\{\\s*${itemName}\\.([\\w.]+)\\s*\\}\\}`, 'g'),
          (_m: string, prop: string) => item?.[prop]?.toString() || ''
        );
        itemContent = itemContent.replace(
          new RegExp(`\\{\\{\\s*${itemName}\\s*\\}\\}`, 'g'),
          item?.toString() || ''
        );
        return itemContent;
      }).join('');
    });
  }

  private async processLorebook(entries: LorebookEntry[], context: MatchingContext): Promise<string> {
    const updater = createLorebookUpdater();
    const result = await updater.update(entries, context);

    if (result.entries.length === 0) {
      return '';
    }

    return result.entries.map(e => {
      let content = e.entry.content;
      if (e.entry.comment) {
        content += `\n\n[${e.entry.comment}]`;
      }
      return content;
    }).join('\n\n');
  }

  composeBasicPrompt(
    character: any,
    messages: any[] = [],
    activeLorebook: LorebookEntry[] = []
  ): string {
    let prompt = '';

    if (character.data?.system_prompt) {
      prompt += character.data.system_prompt + '\n\n';
    }

    if (character.data?.personality) {
      prompt += `Personality: ${character.data.personality}\n\n`;
    }

    if (character.data?.scenario) {
      prompt += `Scenario: ${character.data.scenario}\n\n`;
    }

    if (activeLorebook && activeLorebook.length > 0) {
      prompt += 'Relevant Knowledge:\n';
      for (const entry of activeLorebook) {
        prompt += `- ${entry.content}\n`;
      }
      prompt += '\n';
    }

    const history = this.formatConversationHistory(messages);
    if (history) {
      prompt += `Conversation History:\n${history}\n\n`;
    }

    return prompt.trim();
  }

  private formatConversationHistory(messages: any[]): string {
    if (messages.length === 0) {
      return '';
    }
    return messages.map(msg => `${msg.role}: ${msg.content}`).join('\n');
  }

  calculateTokenCount(text: string): number {
    return Math.ceil(text.length / 4);
  }

  registerCBSFilters(): void {
    // Already registered in constructor
  }

  async processMessage(
    sessionId: string,
    userMessage: string
  ): Promise<{ success: boolean; data?: any; error?: any }> {
    try {
      console.debug({ sessionId }, 'Processing message with AI');

      // 1. Get session
      const sessionResult = await conversationManager.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: `Session ${sessionId} not found`
          }
        };
      }

      const session = sessionResult.data;

      // 2. Get character
      const characterResult = await characterService.loadCharacter(session.characterId);
      if (!characterResult.success || !characterResult.data) {
        return {
          success: false,
          error: {
            code: 'CHARACTER_NOT_FOUND',
            message: `Character ${session.characterId} not found`
          }
        };
      }

      const character = characterResult.data;

      // 3. Get lorebook entries - convert LorebookContext to MatchingContext
      const matchingContext = {
        turnCount: session.metadata?.totalMessages || 0,
        messageHistory: session.messages.map(m => `${m.role}: ${m.content}`),
        tokenBudget: session.lorebookContext?.tokenBudget || 2000
      };

      const updater = createLorebookUpdater();
      const lorebookResult = await updater.update(
        session.lorebookContext?.availableEntries || [],
        matchingContext
      );

      // 4. Compose prompt
      const prompt = this.composeBasicPrompt(
        character,
        [...session.messages, {
          id: `user_${Date.now()}`,
          role: 'user',
          content: userMessage,
          timestamp: new Date()
        }],
        lorebookResult.entries.map(e => e.entry)
      );

      console.debug({
        sessionId,
        messageCount: session.messages.length + 1,
        lorebookCount: lorebookResult.entries.length
      }, 'Composed prompt for AI');

      // 5. Call AI provider
      const aiProvider = AIProviderFactory.create('openai');
      const aiResponse = await aiProvider.chat({
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: userMessage }
        ],
        model: 'deepseek-v3-1-250821',
        temperature: 0.7,
        maxTokens: 2000,
        sessionId: sessionId
      });

      // 6. Create response message
      const responseMessage: ChatMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        role: 'assistant',
        content: aiResponse.content,
        timestamp: new Date(),
        metadata: {
          tokenCount: aiResponse.usage?.total || 0,
          lorebookReferences: lorebookResult.entries.map(e => e.entry.content.substring(0, 50))
        }
      };

      // Note: conversationManager.sendMessage will add this message to session
      return {
        success: true,
        data: responseMessage
      };

    } catch (error) {
      console.error({ sessionId, error }, 'Failed to process message');
      return {
        success: false,
        error: {
          code: 'TEMPLATE_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error',
          details: error
        }
      };
    }
  }
}

// 导出单例
export const templateEngine = new CCV3TemplateEngine();
