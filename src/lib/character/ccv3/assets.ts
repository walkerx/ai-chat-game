/**
 * CCV3 Asset Management - Simplified
 * 合并了：manager.ts, cache.ts, types.ts
 * 保留功能但简化设计
 */

import { promises as fs } from 'fs';
import path from 'path';

export interface Asset {
  type: 'icon' | 'image' | 'audio';
  uri: string;
  name: string;
  ext: string;
  data?: Buffer;
}

export class AssetManager {
  private cache = new Map<string, Asset>();
  private loaders: Map<string, (uri: string) => Promise<Asset>> = new Map();

  constructor() {
    // 注册默认loader
    this.loaders.set('embedded', this.loadEmbedded.bind(this));
    this.loaders.set('http', this.loadHttp.bind(this));
    this.loaders.set('data', this.loadDataUri.bind(this));
    this.loaders.set('file', this.loadFile.bind(this));
  }

  async loadAsset(uri: string): Promise<Asset> {
    // 检查缓存
    const cached = this.cache.get(uri);
    if (cached) return cached;

    // 选择loader
    const scheme = uri.split('://')[0];
    const loader = this.loaders.get(scheme);
    if (!loader) {
      throw new Error(`No loader for scheme: ${scheme}`);
    }

    // 加载资产
    const asset = await loader(uri);
    this.cache.set(uri, asset);
    return asset;
  }

  private async loadEmbedded(uri: string): Promise<Asset> {
    // 从角色卡片内嵌资源加载
    const path = uri.replace('embedded://', '');
    return {
      type: 'image',
      uri,
      name: path,
      ext: path.split('.').pop() || ''
    };
  }

  private async loadHttp(uri: string): Promise<Asset> {
    // HTTP资源
    const response = await fetch(uri);
    const buffer = Buffer.from(await response.arrayBuffer());
    return {
      type: 'image',
      uri,
      name: uri.split('/').pop() || 'asset',
      ext: uri.split('.').pop() || '',
      data: buffer
    };
  }

  private async loadDataUri(uri: string): Promise<Asset> {
    // Base64 data URI
    const match = uri.match(/^data:(.+);base64,(.+)$/);
    if (!match) throw new Error('Invalid data URI');
    return {
      type: match[1].split('/')[0] as any,
      uri,
      name: 'data-asset',
      ext: match[1].split('/')[1] || '',
      data: Buffer.from(match[2], 'base64')
    };
  }

  private async loadFile(uri: string): Promise<Asset> {
    // 本地文件系统
    const filePath = uri.replace('file://', '');
    const data = await fs.readFile(filePath);
    return {
      type: 'image',
      uri,
      name: path.basename(filePath),
      ext: path.extname(filePath).slice(1),
      data
    };
  }

  preload(uris: string[]): Promise<Asset[]> {
    return Promise.all(uris.map(uri => this.loadAsset(uri)));
  }

  clearCache(): void {
    this.cache.clear();
  }
}

// 导出单例
export const assetManager = new AssetManager();
