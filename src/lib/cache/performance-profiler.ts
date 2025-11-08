/**
 * Performance measurement types
 */
export type OperationType = 'compile' | 'render' | 'cache_lookup' | 'load_schema' | 'compress' | 'token_count';

/**
 * Individual performance measurement
 */
export interface PerformanceMeasurement {
  id: string;
  operation: OperationType;
  durationMs: number;
  templateKey: string | null;
  timestamp: Date;
  metadata: Record<string, any>;
}

/**
 * Performance profiler for tracking template operations
 */
export class PerformanceProfiler {
  private measurements: PerformanceMeasurement[] = [];
  private startTime: Date;
  private enabled: boolean;

  constructor(
    private readonly maxMeasurements: number = 10000,
    enabled: boolean = process.env.NODE_ENV === 'development'
  ) {
    this.enabled = enabled;
    this.startTime = new Date();
  }

  /**
   * Start timing an operation
   * @param operation Type of operation
   * @param templateKey Associated template key
   * @param metadata Additional metadata
   * @returns Timer handle for stopping
   */
  startTimer(
    operation: OperationType,
    templateKey?: string,
    metadata?: Record<string, any>
  ): PerformanceTimer {
    return new PerformanceTimer(operation, templateKey || null, metadata || {}, this);
  }

  /**
   * Record a measurement directly
   * @param durationMs Duration in milliseconds
   * @param operation Type of operation
   * @param templateKey Associated template key
   * @param metadata Additional metadata
   */
  record(
    durationMs: number,
    operation: OperationType,
    templateKey?: string,
    metadata?: Record<string, any>
  ): void {
    if (!this.enabled) return;

    const measurement: PerformanceMeasurement = {
      id: this.generateId(),
      operation,
      durationMs,
      templateKey: templateKey || null,
      timestamp: new Date(),
      metadata: metadata || {}
    };

    this.measurements.push(measurement);

    // Check retention limit
    if (this.measurements.length > this.maxMeasurements) {
      // Remove oldest measurements (keep last 80% to avoid losing recent data)
      const keepCount = Math.floor(this.maxMeasurements * 0.8);
      this.measurements = this.measurements.slice(-keepCount);
    }
  }

  /**
   * Get all measurements for an operation type
   */
  getMeasurements(operation?: OperationType): PerformanceMeasurement[] {
    if (!operation) return [...this.measurements];
    return this.measurements.filter(m => m.operation === operation);
  }

  /**
   * Get average duration for an operation
   */
  getAverageDuration(operation: OperationType): number {
    const measurements = this.getMeasurements(operation);
    if (measurements.length === 0) return 0;

    const total = measurements.reduce((sum, m) => sum + m.durationMs, 0);
    return total / measurements.length;
  }

  /**
   * Get p95 duration for an operation (95th percentile)
   */
  getP95Duration(operation: OperationType): number {
    const measurements = this.getMeasurements(operation);
    if (measurements.length === 0) return 0;

    const sorted = measurements.map(m => m.durationMs).sort((a, b) => a - b);
    const index = Math.floor(sorted.length * 0.95);
    return sorted[index] || 0;
  }

  /**
   * Get performance summary
   */
  getSummary(): PerformanceSummary {
    const operations = ['compile', 'render', 'cache_lookup', 'load_schema', 'compress', 'token_count'] as OperationType[];

    const operationsMap: Record<OperationType, OperationStats> = {} as any;

    for (const op of operations) {
      const measurements = this.getMeasurements(op);
      if (measurements.length === 0) continue;

      operationsMap[op] = {
        count: measurements.length,
        totalDurationMs: measurements.reduce((sum, m) => sum + m.durationMs, 0),
        averageDurationMs: this.getAverageDuration(op),
        p95DurationMs: this.getP95Duration(op),
        minDurationMs: Math.min(...measurements.map(m => m.durationMs)),
        maxDurationMs: Math.max(...measurements.map(m => m.durationMs))
      };
    }

    const summary: PerformanceSummary = {
      totalMeasurements: this.measurements.length,
      uptimeMs: Date.now() - this.startTime.getTime(),
      startTime: this.startTime,
      operations: operationsMap
    };

    return summary;
  }

  /**
   * Get performance summary for API responses
   */
  toJSON(): Record<string, any> {
    const summary = this.getSummary();

    // Get current heap usage
    const memUsage = process.memoryUsage();

    return {
      totalMeasurements: summary.totalMeasurements,
      uptimeMs: summary.uptimeMs,
      startTime: summary.startTime.toISOString(),
      heap: {
        usedMB: Math.round((memUsage.heapUsed / 1024 / 1024) * 100) / 100,
        totalMB: Math.round((memUsage.heapTotal / 1024 / 1024) * 100) / 100,
        externalMB: Math.round((memUsage.external / 1024 / 1024) * 100) / 100,
        rssMB: Math.round((memUsage.rss / 1024 / 1024) * 100) / 100
      },
      operations: Object.fromEntries(
        Object.entries(summary.operations).map(([op, stats]) => [
          op,
          {
            count: stats.count,
            totalDurationMs: Math.round(stats.totalDurationMs * 100) / 100,
            averageDurationMs: Math.round(stats.averageDurationMs * 100) / 100,
            p95DurationMs: Math.round(stats.p95DurationMs * 100) / 100,
            minDurationMs: Math.round(stats.minDurationMs * 100) / 100,
            maxDurationMs: Math.round(stats.maxDurationMs * 100) / 100
          }
        ])
      )
    };
  }

  /**
   * Reset all measurements
   */
  reset(): void {
    this.measurements = [];
    this.startTime = new Date();
  }

  /**
   * Enable or disable profiling
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Check if profiling is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Generate unique measurement ID
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Performance timer for automatic measurement
 */
export class PerformanceTimer {
  private readonly startTime: number;

  constructor(
    private operation: OperationType,
    private templateKey: string | null,
    private metadata: Record<string, any>,
    private profiler: PerformanceProfiler
  ) {
    this.startTime = performance.now();
  }

  /**
   * Stop timing and record measurement
   * @param additionalMetadata Additional metadata to merge
   */
  stop(additionalMetadata?: Record<string, any>): number {
    const endTime = performance.now();
    const durationMs = endTime - this.startTime;

    const metadata = { ...this.metadata, ...(additionalMetadata || {}) };

    // Convert null to undefined for templateKey
    const templateKey = this.templateKey || undefined;

    this.profiler.record(durationMs, this.operation, templateKey, metadata);

    return durationMs;
  }
}

/**
 * Performance statistics for an operation
 */
interface OperationStats {
  count: number;
  totalDurationMs: number;
  averageDurationMs: number;
  p95DurationMs: number;
  minDurationMs: number;
  maxDurationMs: number;
}

/**
 * Complete performance summary
 */
interface PerformanceSummary {
  totalMeasurements: number;
  uptimeMs: number;
  startTime: Date;
  operations: Record<OperationType, OperationStats>;
}
