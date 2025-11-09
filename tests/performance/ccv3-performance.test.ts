/**
 * CCV3 Performance Test Scenarios (T043)
 *
 * Tests for:
 * - 50+ concurrent sessions
 * - <3s average response time
 * - 100ms lorebook matching
 * - Load testing and stress testing
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { sessionManager } from '@/lib/ccv3/session-manager';
import { lorebookEngine } from '@/lib/ccv3/lorebook-engine';
import { templateEngine } from '@/lib/ccv3/template-engine';
import { characterService } from '@/lib/ccv3/character-service';

describe('CCV3 Performance Tests (T043)', () => {
  const CONCURRENT_USERS = 50;
  const TEST_ITERATIONS = 100;
  const MAX_ACCEPTABLE_RESPONSE_TIME = 3000; // 3 seconds
  const MAX_ACCEPTABLE_LOREBOOK_TIME = 100; // 100ms

  beforeAll(async () => {
    // Reset performance metrics
    sessionManager.resetPerformanceMetrics();
    logger.info('Starting CCV3 performance tests');
  });

  afterAll(() => {
    // Log final performance statistics
    sessionManager.logPerformance();
  });

  describe('Concurrent Session Handling', () => {
    it(`should handle ${CONCURRENT_USERS} concurrent sessions`, async () => {
      const startTime = performance.now();
      const sessionPromises: Promise<any>[] = [];

      // Create multiple concurrent sessions
      for (let i = 0; i < CONCURRENT_USERS; i++) {
        const promise = sessionManager.createSession({
          userId: `user-${i}`,
          characterId: `character-${i % 5}`,
        });
        sessionPromises.push(promise);
      }

      const results = await Promise.all(sessionPromises);

      // Verify all sessions created successfully
      expect(results.length).toBe(CONCURRENT_USERS);
      const successfulCreations = results.filter(r => r.success);
      expect(successfulCreations.length).toBe(CONCURRENT_USERS);

      const endTime = performance.now();
      const totalTime = endTime - startTime;
      const averageTime = totalTime / CONCURRENT_USERS;

      logger.info({
        totalTime: totalTime.toFixed(2),
        averageTime: averageTime.toFixed(2),
        sessionsCreated: successfulCreations.length
      }, 'Concurrent session creation test completed');

      // Each session should be created in < 1 second on average
      expect(averageTime).toBeLessThan(1000);
    }, 30000); // 30 second timeout

    it('should maintain performance with 100 message operations', async () => {
      const sessions = await createTestSessions(10);
      const startTime = performance.now();
      const messagePromises: Promise<any>[] = [];

      // Send 100 messages across all sessions
      for (let i = 0; i < TEST_ITERATIONS; i++) {
        const session = sessions[i % sessions.length];
        const messagePromise = sessionManager.sendMessage(
          session.id,
          `Test message ${i}`
        );
        messagePromises.push(messagePromise);
      }

      const results = await Promise.all(messagePromises);
      const endTime = performance.now();
      const totalTime = endTime - startTime;
      const averageTime = totalTime / TEST_ITERATIONS;

      const successfulMessages = results.filter(r => r.success);
      expect(successfulMessages.length).toBeGreaterThan(TEST_ITERATIONS * 0.95); // 95% success rate

      logger.info({
        totalTime: totalTime.toFixed(2),
        averageTime: averageTime.toFixed(2),
        successRate: (successfulMessages.length / TEST_ITERATIONS * 100).toFixed(2)
      }, 'Concurrent message handling test completed');

      // Average response time should be < 3 seconds
      expect(averageTime).toBeLessThan(MAX_ACCEPTABLE_RESPONSE_TIME);
    }, 60000); // 60 second timeout
  });

  describe('Lorebook Search Performance', () => {
    it('should perform lorebook search in < 100ms', async () => {
      const character = await loadTestCharacter();
      const iterations = 1000;
      const searchTimes: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const startTime = performance.now();

        await lorebookEngine.searchLorebook(
          'Tell me about dragons and magic',
          character.data.character_book?.entries || [],
          { maxEntries: 3, tokenBudget: 2000 }
        );

        const endTime = performance.now();
        searchTimes.push(endTime - startTime);
      }

      const averageTime = searchTimes.reduce((a, b) => a + b, 0) / iterations;
      const maxTime = Math.max(...searchTimes);

      logger.info({
        averageTime: averageTime.toFixed(2),
        maxTime: maxTime.toFixed(2),
        iterations
      }, 'Lorebook search performance test completed');

      // Average should be < 100ms
      expect(averageTime).toBeLessThan(MAX_ACCEPTABLE_LOREBOOK_TIME);
    });

    it('should handle lorebook with 100+ entries efficiently', async () => {
      const largeCharacterBook = createLargeCharacterBook(100);
      const startTime = performance.now();

      const results = await lorebookEngine.searchLorebook(
        'keyword1 keyword2 keyword3',
        largeCharacterBook.entries,
        { maxEntries: 5, tokenBudget: 2000 }
      );

      const endTime = performance.now();
      const searchTime = endTime - startTime;

      logger.info({
        searchTime: searchTime.toFixed(2),
        entryCount: largeCharacterBook.entries.length,
        matchedEntries: results.length
      }, 'Large lorebook performance test completed');

      // Search should complete in < 200ms even with 100+ entries
      expect(searchTime).toBeLessThan(200);
    });
  });

  describe('Template Engine Performance', () => {
    it('should compose prompts in < 50ms', async () => {
      const character = await loadTestCharacter();
      const messages = createTestMessages(50); // 50 messages
      const iterations = 100;
      const composeTimes: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const startTime = performance.now();

        templateEngine.composePrompt(
          character,
          messages,
          [],
          { includeHistory: true, tokenBudget: 8000 }
        );

        const endTime = performance.now();
        composeTimes.push(endTime - startTime);
      }

      const averageTime = composeTimes.reduce((a, b) => a + b, 0) / iterations;
      const maxTime = Math.max(...composeTimes);

      logger.info({
        averageTime: averageTime.toFixed(2),
        maxTime: maxTime.toFixed(2),
        iterations
      }, 'Template composition performance test completed');

      // Average should be < 50ms
      expect(averageTime).toBeLessThan(50);
    });

    it('should handle long conversation history efficiently', async () => {
      const longMessages = createTestMessages(200); // 200 messages
      const startTime = performance.now();

      const compressed = templateEngine.compressHistory(longMessages, {
        maxRecentMessages: 20,
        tokenBudget: 4000
      });

      const endTime = performance.now();
      const compressTime = endTime - startTime;

      logger.info({
        compressTime: compressTime.toFixed(2),
        originalCount: longMessages.length,
        compressedCount: compressed.recentMessages.length,
        hasSummary: !!compressed.summary
      }, 'Long history compression test completed');

      // Compression should complete in < 100ms
      expect(compressTime).toBeLessThan(100);

      // Should reduce message count
      expect(compressed.recentMessages.length).toBeLessThan(longMessages.length);
    });
  });

  describe('Memory Management', () => {
    it('should clean up expired sessions efficiently', async () => {
      // Create 100 sessions
      const sessions = await createTestSessions(100);

      // Mark all as expired (simulate time passage)
      for (const session of sessions) {
        session.status = 'expired';
      }

      const startTime = performance.now();
      const cleanupResult = sessionManager.cleanupExpiredSessions();
      const endTime = performance.now();
      const cleanupTime = endTime - startTime;

      logger.info({
        cleanupTime: cleanupTime.toFixed(2),
        cleanedCount: cleanupResult.cleanedCount,
        memoryFreed: cleanupResult.memoryFreed.toFixed(2)
      }, 'Session cleanup performance test completed');

      // Cleanup should complete in < 500ms
      expect(cleanupTime).toBeLessThan(500);
      expect(cleanupResult.cleanedCount).toBe(100);
    });

    it('should manage memory usage under load', async () => {
      // Create many sessions with long histories
      const sessions = await createTestSessions(50);
      for (const session of sessions) {
        const longMessages = createTestMessages(100);
        for (const message of longMessages) {
          session.messages.push(message);
        }
      }

      const memoryStats = sessionManager.getMemoryStats();

      logger.info({
        totalSessions: memoryStats.totalSessions,
        totalMessages: memoryStats.totalMessages,
        estimatedMemoryUsage: memoryStats.estimatedMemoryUsage.toFixed(2),
        sessionBreakdown: memoryStats.sessionBreakdown
      }, 'Memory usage statistics');

      // Memory usage should be reasonable (less than 50MB)
      expect(memoryStats.estimatedMemoryUsage).toBeLessThan(50);
    });
  });

  describe('End-to-End Performance', () => {
    it('should complete full chat cycle in < 2 seconds', async () => {
      const session = await createTestSession();
      const startTime = performance.now();

      // Full chat cycle: send message
      const result = await sessionManager.sendMessage(
        session.id,
        'Tell me about the ancient dragon'
      );

      const endTime = performance.now();
      const totalTime = endTime - startTime;

      expect(result.success).toBe(true);

      logger.info({
        totalTime: totalTime.toFixed(2),
        sessionId: session.id
      }, 'End-to-end chat cycle test completed');

      // Full cycle should be < 2 seconds
      expect(totalTime).toBeLessThan(2000);
    }, 10000);

    it('should maintain < 3s average response time under load', async () => {
      const sessions = await createTestSessions(20);
      const responseTimes: number[] = [];

      // Send 50 messages and measure response times
      for (let i = 0; i < 50; i++) {
        const session = sessions[i % sessions.length];
        const startTime = performance.now();

        await sessionManager.sendMessage(
          session.id,
          `Performance test message ${i}`
        );

        const endTime = performance.now();
        responseTimes.push(endTime - startTime);
      }

      const averageTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      const maxTime = Math.max(...responseTimes);

      logger.info({
        averageTime: averageTime.toFixed(2),
        maxTime: maxTime.toFixed(2),
        messageCount: responseTimes.length,
        successRate: (responseTimes.filter(t => t < MAX_ACCEPTABLE_RESPONSE_TIME).length / responseTimes.length * 100).toFixed(2)
      }, 'Response time under load test completed');

      // Average should be < 3 seconds
      expect(averageTime).toBeLessThan(MAX_ACCEPTABLE_RESPONSE_TIME);

      // 95% of requests should be under 3 seconds
      const underTimeCount = responseTimes.filter(t => t < MAX_ACCEPTABLE_RESPONSE_TIME).length;
      expect(underTimeCount / responseTimes.length).toBeGreaterThan(0.95);
    }, 60000);
  });

  describe('Performance Metrics', () => {
    it('should track performance metrics accurately', async () => {
      // Generate some load
      const sessions = await createTestSessions(10);
      for (let i = 0; i < 50; i++) {
        const session = sessions[i % sessions.length];
        await sessionManager.sendMessage(session.id, `Metric test ${i}`);
      }

      const metrics = sessionManager.getPerformanceStats();

      logger.info({
        totalRequests: metrics.totalRequests,
        averageResponseTime: metrics.averageResponseTime.toFixed(2),
        activeSessions: metrics.activeSessions,
        requestsPerMinute: metrics.requestsPerMinute
      }, 'Performance metrics test completed');

      expect(metrics.totalRequests).toBeGreaterThan(0);
      expect(metrics.averageResponseTime).toBeGreaterThan(0);
      expect(metrics.activeSessions).toBe(10);
      expect(metrics.requestsPerMinute).toBeGreaterThan(0);
    });
  });
});

// =============================================================================
// Test Helpers
// =============================================================================

async function createTestSessions(count: number): Promise<any[]> {
  const sessions = [];
  for (let i = 0; i < count; i++) {
    const result = await sessionManager.createSession({
      userId: `test-user-${i}`,
      characterId: `test-character-${i % 5}`,
    });
    if (result.success && result.data) {
      sessions.push(result.data);
    }
  }
  return sessions;
}

async function createTestSession(): Promise<any> {
  const result = await sessionManager.createSession({
    userId: 'test-user',
    characterId: 'test-character',
  });
  if (result.success && result.data) {
    return result.data;
  }
  throw new Error('Failed to create test session');
}

async function loadTestCharacter(): Promise<any> {
  // Load elder-sage character for testing
  const result = await characterService.loadCharacter('elder-sage');
  if (result.success && result.data) {
    return result.data;
  }
  // Return mock character if not found
  return {
    data: {
      name: 'Test Character',
      personality: 'Test personality',
      scenario: 'Test scenario',
      system_prompt: 'Test system prompt',
      character_book: {
        name: 'Test Book',
        entries: [
          {
            keys: ['dragon', 'dragons'],
            content: 'Dragons are powerful magical creatures',
            enabled: true,
            insertion_order: 1,
            use_regex: false,
            constant: false
          }
        ]
      }
    }
  };
}

function createTestMessages(count: number): any[] {
  const messages = [];
  for (let i = 0; i < count; i++) {
    messages.push({
      id: `msg-${i}`,
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `This is test message ${i}`,
      timestamp: new Date(),
    });
  }
  return messages;
}

function createLargeCharacterBook(entryCount: number): { entries: any[] } {
  const entries = [];
  for (let i = 0; i < entryCount; i++) {
    entries.push({
      keys: [`keyword${i}`, `term${i}`],
      content: `This is test lorebook entry number ${i} with some content`,
      enabled: true,
      insertion_order: i,
      use_regex: false,
      constant: false
    });
  }
  return { entries };
}

const logger = {
  info: (obj: any, msg?: string) => console.log(`[INFO] ${msg || ''}`, obj),
  warn: (obj: any, msg?: string) => console.warn(`[WARN] ${msg || ''}`, obj),
  error: (obj: any, msg?: string) => console.error(`[ERROR] ${msg || ''}`, obj),
};
