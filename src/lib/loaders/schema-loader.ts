import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../logger';

/**
 * Schema Loader for asynchronous loading of validation schemas
 * Reduces cold start time by loading schemas in parallel
 */

interface SchemaLoadResult {
  name: string;
  schema: any;
  success: boolean;
  error?: string;
  loadTime: number;
}

interface SchemaLoaderConfig {
  schemasDir: string;
  timeoutMs?: number;
  maxRetries?: number;
}

export class SchemaLoader {
  private schemas: Map<string, any> = new Map();
  private config: SchemaLoaderConfig;
  private isLoading = false;
  private loadPromise: Promise<void> | null = null;

  constructor(config: SchemaLoaderConfig) {
    this.config = {
      timeoutMs: 5000, // 5 second timeout
      maxRetries: 2,
      ...config,
    };
  }

  /**
   * Load all schemas asynchronously
   * Uses Promise.all for parallel loading
   */
  async loadAllSchemas(): Promise<void> {
    if (this.isLoading && this.loadPromise) {
      // Already loading, wait for existing load to complete
      return this.loadPromise;
    }

    this.isLoading = true;
    const startTime = Date.now();

    this.loadPromise = this._performLoad();

    try {
      await this.loadPromise;
      const loadTime = Date.now() - startTime;
      logger.info({
        msg: 'All schemas loaded successfully',
        action: 'loadAllSchemas',
        schemaCount: this.schemas.size,
        loadTimeMs: loadTime,
      });
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Internal load implementation
   */
  private async _performLoad(): Promise<void> {
    const { schemasDir, timeoutMs, maxRetries } = this.config;

    // Check if directory exists
    if (!fs.existsSync(schemasDir)) {
      logger.warn({
        msg: 'Schemas directory not found',
        action: '_performLoad',
        schemasDir,
      });
      return;
    }

    // Read schema files
    let schemaFiles: string[];
    try {
      schemaFiles = fs.readdirSync(schemasDir)
        .filter(file => file.endsWith('.json'));
    } catch (error) {
      logger.error({
        msg: 'Failed to read schemas directory',
        action: '_performLoad',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return;
    }

    if (schemaFiles.length === 0) {
      logger.info({
        msg: 'No schema files found',
        action: '_performLoad',
        schemasDir,
      });
      return;
    }

    // Load schemas in parallel with timeout and retry logic
    const loadPromises = schemaFiles.map(file =>
      this.loadSchemaFile(path.join(schemasDir, file), file, maxRetries!)
    );

    const results = await Promise.all(loadPromises);

    // Process results
    for (const result of results) {
      if (result.success) {
        this.schemas.set(result.name, result.schema);
        logger.debug({
          msg: 'Schema loaded',
          action: '_performLoad',
          schemaName: result.name,
          loadTimeMs: result.loadTime,
        });
      } else {
        logger.warn({
          msg: 'Failed to load schema',
          action: '_performLoad',
          schemaName: result.name,
          error: result.error,
        });
      }
    }
  }

  /**
   * Load a single schema file with timeout and retry
   */
  private async loadSchemaFile(
    filePath: string,
    fileName: string,
    maxRetries: number
  ): Promise<SchemaLoadResult> {
    const schemaName = fileName.replace('.json', '');
    const startTime = Date.now();

    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        const schema = await this.loadSchemaWithTimeout(filePath, this.config.timeoutMs!);
        const loadTime = Date.now() - startTime;

        return {
          name: schemaName,
          schema,
          success: true,
          loadTime,
        };
      } catch (error) {
        const isLastAttempt = attempt === maxRetries + 1;
        const loadTime = Date.now() - startTime;

        if (isLastAttempt) {
          return {
            name: schemaName,
            schema: null,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            loadTime,
          };
        }

        // Wait before retry (exponential backoff)
        const delayMs = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    // Should never reach here
    return {
      name: schemaName,
      schema: null,
      success: false,
      error: 'Max retries exceeded',
      loadTime: Date.now() - startTime,
    };
  }

  /**
   * Load schema with timeout
   */
  private async loadSchemaWithTimeout(filePath: string, timeoutMs: number): Promise<any> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Load timeout after ${timeoutMs}ms`));
      }, timeoutMs);

      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const schema = JSON.parse(content);
        clearTimeout(timer);
        resolve(schema);
      } catch (error) {
        clearTimeout(timer);
        reject(error);
      }
    });
  }

  /**
   * Get a specific schema by name
   */
  getSchema(schemaName: string): any | null {
    return this.schemas.get(schemaName) || null;
  }

  /**
   * Check if a schema exists
   */
  hasSchema(schemaName: string): boolean {
    return this.schemas.has(schemaName);
  }

  /**
   * Get all loaded schema names
   */
  getSchemaNames(): string[] {
    return Array.from(this.schemas.keys());
  }

  /**
   * Get count of loaded schemas
   */
  getSchemaCount(): number {
    return this.schemas.size;
  }

  /**
   * Get loading status
   */
  getStatus(): { isLoading: boolean; schemaCount: number } {
    return {
      isLoading: this.isLoading,
      schemaCount: this.schemas.size,
    };
  }

  /**
   * Clear all loaded schemas
   */
  clear(): void {
    this.schemas.clear();
    logger.debug({
      msg: 'Schema loader cache cleared',
      action: 'clear',
    });
  }
}
