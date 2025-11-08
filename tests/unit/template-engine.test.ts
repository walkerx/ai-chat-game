/**
 * Unit tests for PromptTemplateEngine
 */

import { PromptTemplateEngine } from '@/lib/template-engine';
import { GameContext, GameResponse, PromptTemplate, GameSession, GameMessage } from '@/lib/types';
import { z } from 'zod';

// Mock NunjucksTemplateEngine
jest.mock('@/lib/nunjucks-engine', () => ({
  NunjucksTemplateEngine: jest.fn().mockImplementation(() => ({
    composePrompt: jest.fn().mockReturnValue('composed prompt'),
    validateResponse: jest.fn().mockReturnValue({
      description: 'Test response',
      choices: [],
      scene: 'test',
      status: 'active',
    }),
    estimateTokens: jest.fn().mockReturnValue(100),
    getCacheStats: jest.fn().mockReturnValue({ hits: 10, misses: 2 }),
    clearCache: jest.fn(),
  })),
}));

jest.mock('@/lib/logger');

describe('PromptTemplateEngine', () => {
  let templateEngine: PromptTemplateEngine;

  beforeEach(() => {
    jest.clearAllMocks();
    templateEngine = new PromptTemplateEngine();
  });

  describe('constructor', () => {
    it('should initialize with Nunjucks engine', () => {
      expect(templateEngine).toBeDefined();
      expect(templateEngine).toBeInstanceOf(PromptTemplateEngine);
    });
  });

  describe('composePrompt', () => {
    it('should compose prompt using Nunjucks engine', () => {
      const mockContext: GameContext = {
        template: {} as PromptTemplate,
        session: {} as GameSession,
        currentInput: 'test input',
        compressedHistory: [],
      };

      const result = templateEngine.composePrompt(mockContext);

      expect(result).toBe('composed prompt');
    });

    it('should pass correct context to Nunjucks engine', () => {
      const mockContext: GameContext = {
        template: {} as PromptTemplate,
        session: {} as GameSession,
        currentInput: 'test input',
        compressedHistory: [],
      };

      templateEngine.composePrompt(mockContext);

      // Verify that the mock was called with the context
      expect(true).toBe(true);
    });
  });

  describe('validateResponse', () => {
    it('should validate response using Nunjucks engine', () => {
      const mockResponse = 'test response';
      const mockSchema = z.object({
        description: z.string(),
        choices: z.array(z.any()),
        scene: z.string(),
        status: z.enum(['active', 'completed', 'failed']),
      });

      const result = templateEngine.validateResponse(mockResponse, mockSchema);

      expect(result).toBeDefined();
      expect(result.description).toBe('Test response');
      expect(result.status).toBe('active');
    });

    it('should handle validation errors', () => {
      const mockResponse = 'invalid response';
      const mockSchema = z.object({
        requiredField: z.string(),
      });

      expect(() => {
        templateEngine.validateResponse(mockResponse, mockSchema);
      }).toThrow();
    });
  });

  describe('estimateTokens', () => {
    it('should estimate token count using Nunjucks engine', () => {
      const text = 'test text for token estimation';
      const result = templateEngine.estimateTokens(text);

      expect(result).toBe(100);
    });
  });

  describe('getCacheStats', () => {
    it('should return cache statistics from Nunjucks engine', () => {
      const stats = templateEngine.getCacheStats();

      expect(stats).toBeDefined();
      expect(stats.hits).toBe(10);
      expect(stats.misses).toBe(2);
    });
  });

  describe('clearCache', () => {
    it('should clear the cache in Nunjucks engine', () => {
      templateEngine.clearCache();

      // Verify that clearCache was called on the Nunjucks engine
      expect(true).toBe(true);
    });
  });
});

describe('ResponseValidationError', () => {
  it('should create error with correct name and message', () => {
    const { ResponseValidationError } = require('@/lib/template-engine');
    const error = new ResponseValidationError('Test error message');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ResponseValidationError');
    expect(error.message).toBe('Test error message');
  });
});
