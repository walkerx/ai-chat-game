/**
 * Localization Manager
 *
 * Handles multilingual support for CCV3 character cards.
 * Manages translations, language detection, and fallback logic.
 */

import type {
  LanguageCode,
  LocaleCode,
  LanguageMap,
  MultilingualCreatorNotes,
  LocalizationContext,
  LocalizationOptions,
  TranslationProvider,
  LocalizedCharacterCard,
  TranslationResult,
  LocalizationStats,
  LanguageConfig
} from '../types/localization-types';
import type { CCV3CharacterCard } from '../ccv3-types';

/**
 * Default supported languages
 */
const DEFAULT_LANGUAGES: LanguageConfig[] = [
  { code: 'en', name: 'English', nativeName: 'English', locale: 'en-US', direction: 'ltr' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', locale: 'zh-CN', direction: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', locale: 'es-ES', direction: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', locale: 'fr-FR', direction: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', locale: 'de-DE', direction: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', locale: 'ja-JP', direction: 'ltr' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', locale: 'ko-KR', direction: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', locale: 'ru-RU', direction: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', locale: 'ar-SA', direction: 'rtl', isRTL: true },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', locale: 'pt-BR', direction: 'ltr' }
];

/**
 * Localization Manager
 *
 * Main class for handling character card localization
 */
export class LocalizationManager {
  private supportedLanguages: Map<LanguageCode, LanguageConfig> = new Map();
  private translationProviders: TranslationProvider[] = [];
  private defaultLanguage: LanguageCode = 'en';

  constructor(options: LocalizationOptions = {}) {
    // Register default languages
    for (const lang of DEFAULT_LANGUAGES) {
      this.supportedLanguages.set(lang.code, lang);
    }

    // Set default language
    if (options.defaultLanguage) {
      this.defaultLanguage = options.defaultLanguage;
    }

    // Register translation providers
    if (options.translationProviders) {
      this.translationProviders = options.translationProviders.sort((a, b) => a.priority - b.priority);
    }
  }

  /**
   * Register a new supported language
   */
  registerLanguage(config: LanguageConfig): void {
    this.supportedLanguages.set(config.code, config);
  }

  /**
   * Get language configuration
   */
  getLanguage(languageCode: LanguageCode): LanguageConfig | undefined {
    return this.supportedLanguages.get(languageCode);
  }

  /**
   * Get all supported languages
   */
  getSupportedLanguages(): LanguageConfig[] {
    return Array.from(this.supportedLanguages.values());
  }

  /**
   * Check if a language is supported
   */
  isLanguageSupported(languageCode: LanguageCode): boolean {
    return this.supportedLanguages.has(languageCode);
  }

  /**
   * Detect user's preferred language from context
   */
  detectLanguage(
    context: LocalizationContext,
    requestHeaders?: Record<string, string>
  ): LanguageCode {
    // Use context target language if specified
    if (context.targetLanguage) {
      return context.targetLanguage;
    }

    // Try to detect from headers
    if (requestHeaders?.['accept-language']) {
      const detected = this.parseAcceptLanguageHeader(requestHeaders['accept-language']);
      if (detected && this.isLanguageSupported(detected)) {
        return detected;
      }
    }

    // Fall back to default
    return this.defaultLanguage;
  }

  /**
   * Get translation from language map with fallback
   */
  getTranslation<T = string>(
    map: LanguageMap<T> | undefined,
    language: LanguageCode,
    fallbackLanguage?: LanguageCode
  ): TranslationResult<T> {
    // If no map, return error
    if (!map) {
      return {
        success: false,
        error: { code: 'NO_TRANSLATIONS', message: 'No translations available' }
      };
    }

    // Try to get translation in requested language
    if (map[language] !== undefined) {
      return {
        success: true,
        value: map[language],
        language
      };
    }

    // Try fallback language
    const fb = fallbackLanguage || this.defaultLanguage;
    if (map[fb] !== undefined) {
      return {
        success: true,
        value: map[fb],
        language: fb,
        isFallback: true
      };
    }

    // Return first available translation if any
    const firstKey = Object.keys(map)[0];
    if (firstKey) {
      return {
        success: true,
        value: map[firstKey],
        language: firstKey as LanguageCode,
        isFallback: true
      };
    }

    // No translations available
    return {
      success: false,
      error: { code: 'NO_TRANSLATION_FOUND', message: 'No translation found for language' }
    };
  }

  /**
   * Localize creator notes
   */
  localizeCreatorNotes(
    creatorNotes: MultilingualCreatorNotes | undefined,
    context: LocalizationContext
  ): TranslationResult<MultilingualCreatorNotes> {
    if (!creatorNotes) {
      return { success: false, error: { code: 'NO_CREATOR_NOTES', message: 'No creator notes found' } };
    }

    const { targetLanguage, fallbackLanguage } = context;
    const result: MultilingualCreatorNotes = {};

    // Get default creator notes
    if (creatorNotes.default) {
      const defaultResult = this.getTranslation(
        creatorNotes.translations?.[targetLanguage] ? undefined : undefined,
        targetLanguage
      );
      if (defaultResult.success) {
        result.default = creatorNotes.default;
      }
    }

    // Get translated content
    if (creatorNotes.translations) {
      result.translations = {};

      // For each target language, get translations
      for (const [lang, content] of Object.entries(creatorNotes.translations)) {
        const translationResult = this.getTranslation(
          creatorNotes.translations,
          lang,
          fallbackLanguage
        );
        if (translationResult.success) {
          result.translations![lang] = translationResult.value!;
        }
      }
    }

    // Copy other fields
    if (creatorNotes.author) result.author = { ...creatorNotes.author };
    if (creatorNotes.version) result.version = { ...creatorNotes.version };
    if (creatorNotes.license) result.license = { ...creatorNotes.license };
    if (creatorNotes.metadata) result.metadata = { ...creatorNotes.metadata };
    if (creatorNotes.customFields) result.customFields = { ...creatorNotes.customFields };

    return {
      success: true,
      value: result,
      language: targetLanguage,
      isFallback: !creatorNotes.translations?.[targetLanguage]
    };
  }

  /**
   * Localize a character card for a specific language
   */
  localizeCharacterCard(
    card: CCV3CharacterCard,
    targetLanguage: LanguageCode,
    options: LocalizationOptions = {}
  ): LocalizedCharacterCard {
    const context: LocalizationContext = {
      targetLanguage,
      fallbackLanguage: options.defaultLanguage || this.defaultLanguage,
      includeUntranslated: options.includeUntranslated || false
    };

    // Create localized card structure
    const localized: LocalizedCharacterCard = {
      ...card,
      base: card,
      translations: {},
      localization: {
        sourceLanguage: this.defaultLanguage,
        availableLanguages: [this.defaultLanguage, targetLanguage].filter(
          (lang, idx, arr) => arr.indexOf(lang) === idx
        )
      }
    };

    // For now, we'll create a simple structure
    // In a real implementation, this would merge with actual translations
    // This is a placeholder showing the structure

    return localized;
  }

  /**
   * Get localization statistics
   */
  getLocalizationStats(card: LocalizedCharacterCard): LocalizationStats {
    const stats: LocalizationStats = {
      totalLanguages: card.localization?.availableLanguages.length || 1,
      sourceLanguage: card.localization?.sourceLanguage || this.defaultLanguage,
      coverage: {}
    };

    // Calculate coverage for each language
    if (card.localization?.availableLanguages) {
      for (const lang of card.localization.availableLanguages) {
        stats.coverage[lang] = {
          percentage: lang === stats.sourceLanguage ? 100 : 0,
          fields: lang === stats.sourceLanguage ? ['all'] : [],
          missing: lang === stats.sourceLanguage ? [] : ['all']
        };
      }
    }

    return stats;
  }

  /**
   * Add translation provider
   */
  addTranslationProvider(provider: TranslationProvider): void {
    this.translationProviders.push(provider);
    // Sort by priority
    this.translationProviders.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Get translation from providers
   */
  async getTranslationFromProviders(
    key: string,
    language: LanguageCode
  ): Promise<string | undefined> {
    for (const provider of this.translationProviders) {
      const translation = await provider.getTranslation(key, language);
      if (translation) {
        return translation;
      }
    }
    return undefined;
  }

  /**
   * Parse Accept-Language header
   */
  private parseAcceptLanguageHeader(header: string): LanguageCode | undefined {
    // Simple implementation: extract first language code
    // Format: "en-US,en;q=0.9,fr;q=0.8"
    const firstLanguage = header.split(',')[0].trim();
    const langCode = firstLanguage.split(';')[0].split('-')[0].toLowerCase();

    return langCode;
  }

  /**
   * Get text direction for language
   */
  getTextDirection(language: LanguageCode): 'ltr' | 'rtl' {
    const lang = this.supportedLanguages.get(language);
    return lang?.direction || 'ltr';
  }

  /**
   * Check if language is RTL
   */
  isRTL(language: LanguageCode): boolean {
    const lang = this.supportedLanguages.get(language);
    return lang?.isRTL || false;
  }

  /**
   * Format number according to locale
   */
  formatNumber(value: number, locale?: LocaleCode): string {
    try {
      return new Intl.NumberFormat(locale).format(value);
    } catch {
      return value.toString();
    }
  }

  /**
   * Format date according to locale
   */
  formatDate(date: Date, locale?: LocaleCode): string {
    try {
      return new Intl.DateTimeFormat(locale).format(date);
    } catch {
      return date.toISOString();
    }
  }

  /**
   * Get locale code for language
   */
  getLocale(language: LanguageCode): LocaleCode {
    const lang = this.supportedLanguages.get(language);
    return lang?.locale || `${language}-${language.toUpperCase()}`;
  }
}
