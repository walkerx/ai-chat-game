/**
 * Localization Types for CCV3
 *
 * Defines types and interfaces for supporting multilingual character cards
 * and localization features in the CCV3 specification.
 */

import type { CCV3CharacterCard } from '../ccv3-types';

/**
 * ISO 639-1 language code (e.g., 'en', 'zh', 'es')
 */
export type LanguageCode = string;

/**
 * Locale identifier (e.g., 'en-US', 'zh-CN', 'es-ES')
 */
export type LocaleCode = string;

/**
 * Language map structure for storing translations
 * Maps language code to translated content
 */
export interface LanguageMap<T = string> {
  [languageCode: LanguageCode]: T;
}

/**
 * Multilingual creator notes structure
 * Supports both single language and multilingual formats
 */
export interface MultilingualCreatorNotes {
  /** Default/Fallback creator notes (typically in original language) */
  default?: string;

  /** Map of language-specific creator notes */
  translations?: LanguageMap<string>;

  /** Creator information with multilingual support */
  author?: {
    /** Author name in multiple languages */
    name?: LanguageMap<string> | string;

    /** Author contact information (optional) */
    contact?: string;

    /** Author website or profile (optional) */
    website?: string;
  };

  /** Version information */
  version?: {
    /** Version number or identifier */
    number?: string;

    /** Version notes in multiple languages */
    notes?: LanguageMap<string>;
  };

  /** Usage rights and licensing */
  license?: {
    /** License type (e.g., 'CC BY', 'MIT', 'Custom') */
    type?: string;

    /** License text in multiple languages */
    text?: LanguageMap<string>;

    /** Attribution requirements */
    attribution?: LanguageMap<string>;
  };

  /** Metadata timestamps */
  metadata?: {
    /** Creation date */
    createdAt?: string;

    /** Last update date */
    updatedAt?: string;

    /** Original language of the character card */
    sourceLanguage?: LanguageCode;

    /** Languages available in this card */
    availableLanguages?: LanguageCode[];
  };

  /** Custom fields for extended metadata */
  customFields?: LanguageMap<Record<string, any>>;
}

/**
 * Localization context for rendering
 */
export interface LocalizationContext {
  /** Target language for rendering */
  targetLanguage: LanguageCode;

  /** Default/fallback language */
  fallbackLanguage?: LanguageCode;

  /** Whether to include untranslated fields */
  includeUntranslated?: boolean;

  /** Locale code for formatting (includes region) */
  locale?: LocaleCode;
}

/**
 * Localization options
 */
export interface LocalizationOptions {
  /** Default language to use when no translation is available */
  defaultLanguage?: LanguageCode;

  /** Language detection strategy */
  detectionStrategy?: 'header' | 'query' | 'cookie' | 'userPreference' | 'auto';

  /** Whether to fallback to default language if translation is missing */
  fallbackToDefault?: boolean;

  /** Whether to mark untranslated content */
  markUntranslated?: boolean;

  /** Whether to include untranslated fields */
  includeUntranslated?: boolean;

  /** Custom translation providers */
  translationProviders?: TranslationProvider[];
}

/**
 * Translation provider interface
 */
export interface TranslationProvider {
  /** Provider name */
  name: string;

  /** Provider priority (lower number = higher priority) */
  priority: number;

  /** Get translation for a key and language */
  getTranslation(key: string, language: LanguageCode): Promise<string | undefined>;
}

/**
 * Localized character card
 * Extends CCV3CharacterCard with localization support
 */
export interface LocalizedCharacterCard extends CCV3CharacterCard {
  /** Original character card */
  base: CCV3CharacterCard;

  /** Translations for different fields */
  translations?: {
    /** Translated creator notes */
    creatorNotes?: LanguageMap<MultilingualCreatorNotes>;

    /** Translated descriptions */
    description?: LanguageMap<string>;

    /** Translated scenario text */
    scenario?: LanguageMap<string>;

    /** Translated personality */
    personality?: LanguageMap<string>;

    /** Translated first message */
    firstMes?: LanguageMap<string>;

    /** Translated system prompt */
    systemPrompt?: LanguageMap<string>;

    /** Translated alternate greetings */
    alternateGreetings?: LanguageMap<string[]>;

    /** Translated tags */
    tags?: LanguageMap<string[]>;

    /** Translated nicknames */
    nickname?: LanguageMap<string>;

    /** Translated character name */
    name?: LanguageMap<string>;
  };

  /** Localization metadata */
  localization?: {
    /** Original language of the base card */
    sourceLanguage: LanguageCode;

    /** All available languages */
    availableLanguages: LanguageCode[];

    /** Translation completion status */
    translationCoverage?: {
      [languageCode: LanguageCode]: {
        field: string;
        completionPercentage: number;
        lastUpdated?: string;
      }[];
    };
  };
}

/**
 * Translation result
 */
export interface TranslationResult<T = any> {
  /** Whether translation was successful */
  success: boolean;

  /** Translated value */
  value?: T;

  /** Language of the returned value */
  language?: LanguageCode;

  /** Whether this is a fallback to default language */
  isFallback?: boolean;

  /** Missing translations (if any) */
  missing?: string[];

  /** Error information (if translation failed) */
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

/**
 * Localization statistics
 */
export interface LocalizationStats {
  /** Total number of languages supported */
  totalLanguages: number;

  /** Source language */
  sourceLanguage: LanguageCode;

  /** Translation coverage by language */
  coverage: {
    [languageCode: LanguageCode]: {
      percentage: number;
      fields: string[];
      missing: string[];
    };
  };

  /** Date of last translation update */
  lastUpdated?: string;
}

/**
 * Language configuration
 */
export interface LanguageConfig {
  /** Language code (e.g., 'en', 'zh') */
  code: LanguageCode;

  /** Language name in English */
  name: string;

  /** Language name in native script */
  nativeName: string;

  /** Locale code (includes region, e.g., 'en-US') */
  locale: LocaleCode;

  /** Text direction (LTR or RTL) */
  direction: 'ltr' | 'rtl';

  /** Whether this is a right-to-left language */
  isRTL?: boolean;

  /** Character encoding */
  encoding?: string;

  /** Fallback language */
  fallbackLanguage?: LanguageCode;

  /** Custom locale settings */
  localeSettings?: {
    /** Date format */
    dateFormat?: string;

    /** Time format */
    timeFormat?: string;

    /** Number format */
    numberFormat?: string;

    /** Currency code */
    currency?: string;
  };
}
