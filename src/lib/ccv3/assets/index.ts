/**
 * CCV3 Asset Management System
 *
 * Unified asset loading system supporting multiple URI schemes:
 * - embedded:// (from CHARX files)
 * - ccdefault:// (built-in default assets)
 * - http:// and https:// (remote assets)
 * - data: (inline base64 data)
 */

export { CCV3AssetManager, createAssetManager, getGlobalAssetManager, resetGlobalAssetManager } from './manager'
export { createCache, CombinedCache, LRUCache, TTLCache } from './cache'
export { EmbeddedAssetLoader, createEmbeddedAssetLoader, getGlobalEmbeddedAssetLoader, resetGlobalEmbeddedAssetLoader } from './embedded'
export { CcDefaultAssetLoader, createCcDefaultAssetLoader, getGlobalCcDefaultAssetLoader, resetGlobalCcDefaultAssetLoader } from './ccdefault'
export { HttpAssetLoader, createHttpAssetLoader, getGlobalHttpAssetLoader, resetGlobalHttpAssetLoader } from './http'
export { DataUriAssetLoader, createDataUriAssetLoader, getGlobalDataUriAssetLoader, resetGlobalDataUriAssetLoader } from './data'

// Re-export types
export * from './types'
