/**
 * CCV3 JSON Schema Definition
 *
 * Complete JSON Schema for Character Card V3 specification.
 * Based on: https://github.com/kwaroran/ccardlib
 */

export const CCV3_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  $id: 'https://schemas.ai-chat-game.ccv3/character-card-v3.json',
  title: 'Character Card V3',
  description: 'Character Card V3 (CCV3) specification for AI chat games',
  type: 'object',
  additionalProperties: false,
  required: ['spec', 'spec_version', 'data'],
  properties: {
    spec: {
      type: 'string',
      enum: ['chara_card_v3'],
      description: 'Specification identifier for Character Card V3'
    },
    spec_version: {
      type: 'string',
      enum: ['3.0'],
      description: 'Version of the CCV3 specification'
    },
    data: {
      type: 'object',
      additionalProperties: true,
      required: [
        'name',
        'description',
        'tags',
        'creator',
        'character_version',
        'mes_example',
        'extensions',
        'system_prompt',
        'post_history_instructions',
        'first_mes',
        'alternate_greetings',
        'personality',
        'scenario',
        'creator_notes'
      ],
      properties: {
        // CCV2 inherited fields
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 200,
          description: 'Character name'
        },
        description: {
          type: 'string',
          maxLength: 2000,
          description: 'Character description'
        },
        tags: {
          type: 'array',
          items: {
            type: 'string',
            maxLength: 100
          },
          maxItems: 100,
          uniqueItems: true,
          description: 'Character tags for categorization'
        },
        creator: {
          type: 'string',
          maxLength: 200,
          description: 'Character creator name'
        },
        character_version: {
          type: 'string',
          maxLength: 50,
          description: 'Version of this character card'
        },
        mes_example: {
          type: 'string',
          maxLength: 500,
          description: 'Example message for reference'
        },
        extensions: {
          type: 'object',
          description: 'Backward compatibility field for non-spec fields',
          additionalProperties: true
        },
        system_prompt: {
          type: 'string',
          maxLength: 5000,
          description: 'System prompt for the character'
        },
        post_history_instructions: {
          type: 'string',
          maxLength: 2000,
          description: 'Instructions for processing chat history'
        },
        first_mes: {
          type: 'string',
          maxLength: 2000,
          description: 'First message from the character'
        },
        alternate_greetings: {
          type: 'array',
          items: {
            type: 'string',
            maxLength: 2000
          },
          maxItems: 20,
          description: 'Alternative first messages'
        },
        personality: {
          type: 'string',
          maxLength: 2000,
          description: 'Character personality description'
        },
        scenario: {
          type: 'string',
          maxLength: 2000,
          description: 'Scenario description'
        },

        // CCV3 additions
        creator_notes: {
          type: 'string',
          maxLength: 10000,
          description: 'Creator notes and instructions'
        },
        character_book: {
          type: 'object',
          description: 'Character-specific lorebook',
          additionalProperties: false,
          required: ['entries'],
          properties: {
            name: {
              type: 'string',
              maxLength: 200,
              description: 'Name of the lorebook'
            },
            description: {
              type: 'string',
              maxLength: 1000,
              description: 'Description of the lorebook'
            },
            scan_depth: {
              type: 'integer',
              minimum: 0,
              maximum: 100,
              default: 10,
              description: 'How many messages to scan for lorebook triggers'
            },
            token_budget: {
              type: 'integer',
              minimum: 0,
              maximum: 12000,
              default: 2000,
              description: 'Maximum token budget for lorebook entries'
            },
            recursive_scanning: {
              type: 'boolean',
              default: false,
              description: 'Whether to recursively scan lorebook entries'
            },
            extensions: {
              type: 'object',
              additionalProperties: true,
              description: 'Extension data for the lorebook'
            },
            entries: {
              type: 'array',
              minItems: 1,
              maxItems: 1000,
              items: {
                $ref: '#/definitions/lorebookEntry'
              },
              description: 'Lorebook entries'
            }
          }
        },
        assets: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['type', 'uri', 'name', 'ext'],
            properties: {
              type: {
                type: 'string',
                pattern: '^(icon|background|user_icon|emotion|x_.+)$',
                description: 'Type of the asset'
              },
              uri: {
                type: 'string',
                format: 'asset-uri',
                description: 'URI to access the asset'
              },
              name: {
                type: 'string',
                maxLength: 200,
                description: 'Name of the asset'
              },
              ext: {
                type: 'string',
                pattern: '^[a-zA-Z0-9]+$',
                maxLength: 10,
                description: 'File extension of the asset'
              }
            }
          },
          maxItems: 100,
          description: 'Assets associated with the character'
        },
        nickname: {
          type: 'string',
          maxLength: 100,
          description: 'Character nickname for placeholders'
        },
        creator_notes_multilingual: {
          type: 'object',
          patternProperties: {
            '^[a-z]{2}(-[A-Z]{2})?$': {
              type: 'string',
              maxLength: 10000
            }
          },
          additionalProperties: false,
          description: 'Creator notes in multiple languages'
        },
        source: {
          type: 'array',
          items: {
            type: 'string',
            maxLength: 500
          },
          maxItems: 50,
          description: 'Source references for the character'
        },
        group_only_greetings: {
          type: 'array',
          items: {
            type: 'string',
            maxLength: 2000
          },
          maxItems: 20,
          description: 'Greetings for group chats'
        },
        creation_date: {
          type: 'number',
          format: 'timestamp',
          description: 'Unix timestamp of card creation'
        },
        modification_date: {
          type: 'number',
          format: 'timestamp',
          description: 'Unix timestamp of last modification'
        }
      }
    }
  },
  definitions: {
    lorebookEntry: {
      type: 'object',
      additionalProperties: false,
      required: [
        'keys',
        'content',
        'extensions',
        'enabled',
        'insertion_order',
        'use_regex'
      ],
      properties: {
        // Core fields
        keys: {
          type: 'array',
          minItems: 1,
          maxItems: 50,
          items: {
            type: 'string',
            maxLength: 200
          },
          uniqueItems: true,
          description: 'Keys that trigger this lorebook entry'
        },
        content: {
          type: 'string',
          maxLength: 10000,
          description: 'Content to inject when triggered'
        },
        extensions: {
          type: 'object',
          additionalProperties: true,
          description: 'Extension data including decorators'
        },
        enabled: {
          type: 'boolean',
          description: 'Whether this entry is enabled'
        },
        insertion_order: {
          type: 'integer',
          minimum: 0,
          maximum: 10000,
          description: 'Order of insertion (lower = earlier)'
        },

        // V3 additions
        use_regex: {
          type: 'boolean',
          description: 'Whether keys should be treated as regex patterns'
        },
        constant: {
          type: 'boolean',
          description: 'Whether this entry is always included'
        },

        // Optional fields
        name: {
          type: 'string',
          maxLength: 200,
          description: 'Name of the entry'
        },
        priority: {
          type: 'integer',
          minimum: 0,
          maximum: 1000,
          description: 'Priority for token budget management'
        },
        id: {
          type: ['string', 'integer'],
          description: 'Unique identifier for the entry'
        },
        comment: {
          type: 'string',
          maxLength: 1000,
          description: 'Comment or description'
        },

        // Additional matching options
        selective: {
          type: 'boolean',
          description: 'Whether to selectively display this entry'
        },
        secondary_keys: {
          type: 'array',
          minItems: 1,
          maxItems: 50,
          items: {
            type: 'string',
            maxLength: 200
          },
          uniqueItems: true,
          description: 'Secondary keys for matching'
        },
        position: {
          type: 'string',
          enum: ['before_char', 'after_char'],
          description: 'Position in the prompt'
        },

        // Runtime fields (not in spec but may be added)
        _lastMatched: {
          type: 'number',
          format: 'timestamp',
          description: 'When this entry was last matched (runtime)'
        },
        _matchCount: {
          type: 'integer',
          minimum: 0,
          description: 'How many times this entry has been matched (runtime)'
        }
      }
    }
  },
  examples: [
    {
      spec: 'chara_card_v3',
      spec_version: '3.0',
      data: {
        name: 'Example Character',
        description: 'A sample character for testing',
        tags: ['fantasy', 'mage'],
        creator: 'Test Creator',
        character_version: '1.0.0',
        mes_example: 'Hello! I am a character.',
        extensions: {},
        system_prompt: 'You are a helpful character.',
        post_history_instructions: 'Remember previous context.',
        first_mes: 'Greetings! How may I assist you?',
        alternate_greetings: ['Hello there!', 'Greetings!'],
        personality: 'Friendly and helpful',
        scenario: 'In a fantasy tavern',
        creator_notes: 'Use an archaic speaking style',
        nickname: 'Mage',
        creator_notes_multilingual: {
          'ja-JP': '古い言葉で話してください',
          'zh-CN': '使用古老的语言风格'
        },
        group_only_greetings: ['Welcome, travelers!'],
        creation_date: 1640995200000,
        modification_date: 1640995200000
      }
    }
  ]
}

/**
 * Lorebook schema (for standalone lorebook files)
 */
export const LOREBOOK_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  $id: 'https://schemas.ai-chat-game.ccv3/lorebook.json',
  title: 'Lorebook',
  description: 'Standalone lorebook configuration',
  type: 'object',
  additionalProperties: false,
  required: ['entries'],
  properties: {
    name: {
      type: 'string',
      maxLength: 200,
      description: 'Name of the lorebook'
    },
    description: {
      type: 'string',
      maxLength: 1000,
      description: 'Description of the lorebook'
    },
    scan_depth: {
      type: 'integer',
      minimum: 0,
      maximum: 100,
      default: 10,
      description: 'How many messages to scan'
    },
    token_budget: {
      type: 'integer',
      minimum: 0,
      maximum: 12000,
      default: 2000,
      description: 'Token budget limit'
    },
    recursive_scanning: {
      type: 'boolean',
      default: false,
      description: 'Enable recursive scanning'
    },
    extensions: {
      type: 'object',
      additionalProperties: true,
      description: 'Extension data'
    },
    entries: {
      type: 'array',
      minItems: 1,
      maxItems: 1000,
      items: {
        $ref: 'character-card-v3.json#/definitions/lorebookEntry'
      },
      description: 'Lorebook entries'
    }
  }
}

/**
 * Get schema by name
 */
export function getCCV3Schema(name: 'character-card' | 'lorebook') {
  switch (name) {
    case 'character-card':
      return CCV3_SCHEMA
    case 'lorebook':
      return LOREBOOK_SCHEMA
    default:
      throw new Error(`Unknown schema: ${name}`)
  }
}

/**
 * Validate that a value matches the CCV3 schema
 */
export function isValidCCV3Schema(data: unknown): data is typeof CCV3_SCHEMA {
  return (
    typeof data === 'object' &&
    data !== null &&
    'spec' in data &&
    'data' in data
  )
}
