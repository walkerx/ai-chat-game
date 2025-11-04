import { PromptTemplate } from '../types';
import { fantasyAdventureTemplate } from './fantasy-adventure';
import { mysteryDetectiveTemplate } from './mystery-detective';
import { survivalHorrorTemplate } from './survival-horror';

/**
 * 模板仓库
 * 存储所有可用的游戏模板
 */
export class TemplateRepository {
  private templates = new Map<string, PromptTemplate>();

  constructor() {
    this.registerTemplate(fantasyAdventureTemplate);
    this.registerTemplate(mysteryDetectiveTemplate);
    this.registerTemplate(survivalHorrorTemplate);
  }

  /**
   * 注册模板
   */
  registerTemplate(template: PromptTemplate): void {
    this.templates.set(template.id, template);
  }

  /**
   * 获取模板
   */
  getTemplate(id: string): PromptTemplate | null {
    return this.templates.get(id) || null;
  }

  /**
   * 获取所有模板
   */
  getAllTemplates(): PromptTemplate[] {
    return Array.from(this.templates.values());
  }

  /**
   * 根据类型查找模板
   */
  findTemplatesByGenre(genreId: string): PromptTemplate[] {
    return Array.from(this.templates.values()).filter(
      template => template.layers.genre.id === genreId
    );
  }

  /**
   * 搜索模板
   */
  searchTemplates(query: string): PromptTemplate[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.templates.values()).filter(template => {
      return (
        template.layers.genre.name.toLowerCase().includes(lowerQuery) ||
        template.layers.genre.description.toLowerCase().includes(lowerQuery) ||
        template.layers.world.name.toLowerCase().includes(lowerQuery)
      );
    });
  }

  /**
   * 获取模板列表（简化版）
   */
  getTemplatesList(): Array<{
    id: string;
    name: string;
    genre: string;
    description: string;
    world: string;
    version: string;
  }> {
    return Array.from(this.templates.values()).map(template => ({
      id: template.id,
      name: template.layers.genre.name,
      genre: template.layers.genre.id,
      description: template.layers.genre.description,
      world: template.layers.world.name,
      version: template.version,
    }));
  }
}

// 导出单例
export const templateRepository = new TemplateRepository();
