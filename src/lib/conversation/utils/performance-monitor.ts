/**
 * CCV3 - Performance Monitor
 * 性能监控服务 - 封装性能相关逻辑
 */

export interface PerformanceMetrics {
  totalRequests: number;
  totalResponseTime: number;
  averageResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  activeSessions: number;
  requestsPerMinute: number;
  uptime: number;
}

export class PerformanceMonitor {
  private metrics = {
    totalRequests: 0,
    totalResponseTime: 0,
    averageResponseTime: 0,
    minResponseTime: Infinity,
    maxResponseTime: 0,
    activeSessions: 0,
    requestsPerMinute: 0,
    lastMinuteRequests: [] as number[],
    startTime: Date.now(),
  };

  private requestTimestamps: number[] = [];

  /**
   * 测量操作响应时间
   */
  async measureOperation<T>(
    operation: () => Promise<T>,
    operationName: string,
    logCallback?: (data: any) => void
  ): Promise<T> {
    const startTime = performance.now();
    this.updateRequestCount();

    try {
      const result = await operation();
      const endTime = performance.now();
      const responseTime = endTime - startTime;

      this.recordResponseTime(responseTime);

      if (logCallback) {
        logCallback({
          operation: operationName,
          responseTime: responseTime.toFixed(2),
        });
      }

      return result;
    } catch (error) {
      const endTime = performance.now();
      const responseTime = endTime - startTime;

      this.recordResponseTime(responseTime);

      if (logCallback) {
        logCallback({
          operation: operationName,
          responseTime: responseTime.toFixed(2),
          error,
        });
      }

      throw error;
    }
  }

  /**
   * 记录响应时间
   */
  private recordResponseTime(responseTime: number): void {
    this.metrics.totalRequests += 1;
    this.metrics.totalResponseTime += responseTime;
    this.metrics.averageResponseTime =
      this.metrics.totalResponseTime / this.metrics.totalRequests;
    this.metrics.minResponseTime = Math.min(
      this.metrics.minResponseTime,
      responseTime
    );
    this.metrics.maxResponseTime = Math.max(
      this.metrics.maxResponseTime,
      responseTime
    );
  }

  /**
   * 更新请求计数（用于计算每分钟请求数）
   */
  private updateRequestCount(): void {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;

    this.requestTimestamps.push(now);
    this.requestTimestamps = this.requestTimestamps.filter(t => t > oneMinuteAgo);
    this.metrics.requestsPerMinute = this.requestTimestamps.length;
  }

  /**
   * 获取性能指标
   */
  getMetrics(sessionCount?: number): PerformanceMetrics {
    const now = Date.now();
    const uptime = now - this.metrics.startTime;

    const metrics: PerformanceMetrics = {
      totalRequests: this.metrics.totalRequests,
      totalResponseTime: this.metrics.totalResponseTime,
      averageResponseTime: this.metrics.averageResponseTime,
      minResponseTime: this.metrics.minResponseTime === Infinity
        ? 0
        : this.metrics.minResponseTime,
      maxResponseTime: this.metrics.maxResponseTime,
      activeSessions: sessionCount || this.metrics.activeSessions,
      requestsPerMinute: this.metrics.requestsPerMinute,
      uptime,
    };

    return metrics;
  }

  /**
   * 记录会话统计
   */
  recordSessionStats(stats: {
    totalSessions: number;
    activeSessions: number;
    expiredSessions: number;
    totalMessages: number;
  }): void {
    this.metrics.activeSessions = stats.activeSessions;
  }

  /**
   * 生成性能报告
   */
  generateReport(sessionStats: {
    totalSessions: number;
    activeSessions: number;
    expiredSessions: number;
    totalMessages: number;
  }): {
    requestMetrics: {
      total: number;
      perMinute: number;
      averageTime: string;
      minTime: string;
      maxTime: string;
    };
    sessionMetrics: {
      active: number;
      total: number;
    };
    uptime: {
      seconds: string;
      formatted: string;
    };
    warnings: string[];
  } {
    const metrics = this.getMetrics(sessionStats.activeSessions);

    const report = {
      requestMetrics: {
        total: metrics.totalRequests,
        perMinute: metrics.requestsPerMinute,
        averageTime: `${metrics.averageResponseTime.toFixed(2)}ms`,
        minTime: `${metrics.minResponseTime.toFixed(2)}ms`,
        maxTime: `${metrics.maxResponseTime.toFixed(2)}ms`,
      },
      sessionMetrics: {
        active: sessionStats.activeSessions,
        total: sessionStats.totalSessions,
      },
      uptime: {
        seconds: (metrics.uptime / 1000).toFixed(2),
        formatted: this.formatUptime(metrics.uptime),
      },
      warnings: [] as string[],
    };

    // 添加警告
    if (metrics.averageResponseTime > 3000) {
      report.warnings.push(`Average response time is high (>3s): ${metrics.averageResponseTime.toFixed(2)}ms`);
    }

    if (metrics.requestsPerMinute > 100) {
      report.warnings.push(`High request rate detected (>100/min): ${metrics.requestsPerMinute}`);
    }

    if (sessionStats.activeSessions > 50) {
      report.warnings.push(`High number of active sessions (>50): ${sessionStats.activeSessions}`);
    }

    return report;
  }

  /**
   * 格式化运行时间
   */
  private formatUptime(uptimeMs: number): string {
    const seconds = Math.floor(uptimeMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * 重置指标
   */
  reset(): void {
    this.metrics = {
      totalRequests: 0,
      totalResponseTime: 0,
      averageResponseTime: 0,
      minResponseTime: Infinity,
      maxResponseTime: 0,
      activeSessions: 0,
      requestsPerMinute: 0,
      lastMinuteRequests: [],
      startTime: Date.now(),
    };
    this.requestTimestamps = [];
  }
}
