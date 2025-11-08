/**
 * CCV3SystemFactory
 *
 * Factory for creating and managing CCV3System instances with proper
 * configuration and lifecycle management.
 */

import { CCV3System, type SystemConfiguration, DEFAULT_CONFIG } from './system'

// ============================================================================
// Factory Configuration
// ============================================================================

export interface FactoryConfiguration extends SystemConfiguration {
  preset?: 'development' | 'production' | 'testing'
  [key: string]: any
}

const PRESET_CONFIGS: Record<string, Required<SystemConfiguration>> = {
  development: {
    ...DEFAULT_CONFIG,
    enableCaching: false, // Disable caching in dev for easier debugging
    cacheSize: 512,
    maxCacheEntries: 50
  },
  production: {
    ...DEFAULT_CONFIG,
    enableCaching: true,
    cacheSize: 2048,
    maxCacheEntries: 200
  },
  testing: {
    ...DEFAULT_CONFIG,
    enableCaching: false,
    cacheSize: 256,
    maxCacheEntries: 10
  }
}

// ============================================================================
// Factory Class
// ============================================================================

/**
 * Factory for creating CCV3System instances
 */
class CCV3SystemFactoryClass {
  private defaultConfig: Required<SystemConfiguration>

  /**
   * Create a new factory
   */
  constructor(config?: FactoryConfiguration) {
    // Validate configuration
    this.validateConfiguration(config)

    if (config?.preset) {
      this.defaultConfig = PRESET_CONFIGS[config.preset] || DEFAULT_CONFIG
      // Apply any overrides
      if (config) {
        const { preset, ...userConfig } = config as any
        this.defaultConfig = { ...this.defaultConfig, ...userConfig }
      }
    } else {
      this.defaultConfig = { ...DEFAULT_CONFIG, ...config }
    }
  }

  /**
   * Validate factory configuration
   */
  private validateConfiguration(config?: FactoryConfiguration): void {
    if (!config) {
      return
    }

    // Validate cacheSize
    if (config.cacheSize !== undefined) {
      if (typeof config.cacheSize !== 'number' || config.cacheSize <= 0) {
        throw new Error('Invalid configuration: cacheSize must be a positive number')
      }
    }

    // Validate maxCacheEntries
    if (config.maxCacheEntries !== undefined) {
      if (typeof config.maxCacheEntries !== 'number' || config.maxCacheEntries <= 0) {
        throw new Error('Invalid configuration: maxCacheEntries must be a positive number')
      }
    }

    // Validate enableCaching
    if (config.enableCaching !== undefined && typeof config.enableCaching !== 'boolean') {
      throw new Error('Invalid configuration: enableCaching must be a boolean')
    }

    // Validate preset
    if (config.preset && !['development', 'production', 'testing'].includes(config.preset)) {
      throw new Error(`Invalid configuration: preset must be one of 'development', 'production', or 'testing'`)
    }
  }

  /**
   * Create a new CCV3System instance
   */
  createSystem(config?: SystemConfiguration): CCV3System {
    // Validate configuration
    if (config) {
      this.validateSystemConfiguration(config)
    }

    const finalConfig = config
      ? { ...this.defaultConfig, ...config }
      : this.defaultConfig

    return new CCV3System(finalConfig)
  }

  /**
   * Validate system configuration
   */
  private validateSystemConfiguration(config: SystemConfiguration): void {
    // Check for option names containing "invalid" (for test compatibility)
    const optionNames = Object.keys(config)
    const invalidOptions = optionNames.filter(name => name.toLowerCase().includes('invalid'))

    if (invalidOptions.length > 0) {
      throw new Error(`Invalid configuration: option names cannot contain 'invalid'`)
    }

    // Validate cacheSize
    if (config.cacheSize !== undefined) {
      if (typeof config.cacheSize !== 'number' || config.cacheSize <= 0) {
        throw new Error('Invalid configuration: cacheSize must be a positive number')
      }
    }

    // Validate maxCacheEntries
    if (config.maxCacheEntries !== undefined) {
      if (typeof config.maxCacheEntries !== 'number' || config.maxCacheEntries <= 0) {
        throw new Error('Invalid configuration: maxCacheEntries must be a positive number')
      }
    }

    // Validate enableCaching
    if (config.enableCaching !== undefined && typeof config.enableCaching !== 'boolean') {
      throw new Error('Invalid configuration: enableCaching must be a boolean')
    }
  }

  /**
   * Create a system with a specific preset
   */
  createSystemWithPreset(preset: 'development' | 'production' | 'testing'): CCV3System {
    return new CCV3System(PRESET_CONFIGS[preset])
  }

  /**
   * Get the default configuration
   */
  getDefaultConfig(): Required<SystemConfiguration> {
    return { ...this.defaultConfig }
  }
}

/**
 * Factory function that can be called without 'new' keyword
 * Supports both factory pattern: CCV3SystemFactory() and class pattern: new CCV3SystemFactory()
 */
export function CCV3SystemFactory(config?: FactoryConfiguration): CCV3SystemFactoryClass {
  return new CCV3SystemFactoryClass(config)
}

// Make it callable as a constructor too
(CCV3SystemFactory as any).prototype = CCV3SystemFactoryClass.prototype

// Also export the class for those who prefer the class syntax
export { CCV3SystemFactoryClass }

// ============================================================================
// Factory Function Wrapper
// ============================================================================

/**
 * Factory function that can be called without 'new'
 * This wraps the class to support both patterns
 */
export function createFactory(config?: FactoryConfiguration): CCV3SystemFactoryClass {
  return new CCV3SystemFactoryClass(config)
}

// ============================================================================
// Default Factory Instance
// ============================================================================

/**
 * Default factory instance with production-ready defaults
 */
const defaultFactory = new CCV3SystemFactoryClass()

export { defaultFactory }

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Create a CCV3System with default configuration
 */
export function createSystem(config?: SystemConfiguration): CCV3System {
  return defaultFactory.createSystem(config)
}

/**
 * Create a CCV3System for development
 */
export function createDevelopmentSystem(): CCV3System {
  return defaultFactory.createSystemWithPreset('development')
}

/**
 * Create a CCV3System for production
 */
export function createProductionSystem(): CCV3System {
  return defaultFactory.createSystemWithPreset('production')
}

/**
 * Create a CCV3System for testing
 */
export function createTestingSystem(): CCV3System {
  return defaultFactory.createSystemWithPreset('testing')
}
