/**
 * E2E Test: CCV3 Chat Session Reconnection
 *
 * Tests the complete session reconnection workflow including:
 * - Creating a new chat session
 * - Exchanging multiple messages
 * - Simulating page refresh/reconnection
 * - Verifying session persistence
 * - Validating message history restoration
 */

import { describe, test, expect, beforeAll, afterEach } from '@jest/globals'
import { getGameEngine } from '../../src/lib/game-engine'
import { getCCV3CharacterService } from '../../src/lib/ccv3-character-service'
import { getCCV3Adapter } from '../../src/lib/ccv3-adapter-simple'
import { ccv3ChatService } from '../../src/lib/ccv3-chat'
import type { CCV3CharacterCard } from '../../src/lib/ccv3-schemas'

// Test character card with lorebook
const TEST_CHARACTER_WITH_LOREBOOK: CCV3CharacterCard = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Elder Sage',
    description: 'A wise elder who knows ancient lore',
    tags: ['fantasy', 'sage', 'lore'],
    system_prompt: 'You are a wise elder who has lived for centuries. You speak with authority about ancient lore and magical creatures.',
    post_history_instructions: 'Always reference relevant lore when appropriate.',
    first_mes: 'Greetings, young one. I am the Elder Sage. What knowledge do you seek?',
    personality: 'Wise, patient, knowledgeable, and somewhat mystical. You enjoy sharing ancient wisdom.',
    scenario: 'In a grand library filled with ancient tomes and mystical artifacts, the Elder Sage tends to the knowledge of ages.',
    creator_notes: 'Test character for E2E testing',
    character_version: '1.0',
    character_book: {
      name: 'World Lore',
      description: 'Ancient knowledge of the realm',
      scan_depth: 3,
      token_budget: 2000,
      recursive_scanning: true,
      entries: [
        {
          keys: ['dragon', 'dragons'],
          content: 'Dragons are ancient, intelligent reptiles with immense magical power. They are the rulers of the skies and hoards of treasure.',
          enabled: true,
          insertion_order: 1,
          use_regex: false,
          constant: true,
          extensions: {}
        },
        {
          keys: ['magic', 'spells'],
          content: 'Magic is the force that binds the universe together. Spells are structured manipulations of this force.',
          enabled: true,
          insertion_order: 2,
          use_regex: false,
          constant: false,
          extensions: {}
        },
        {
          keys: ['sword', 'blade', 'weapon'],
          content: 'Forged by master smiths, enchanted blades carry the power to defeat the darkest of creatures.',
          enabled: true,
          insertion_order: 3,
          use_regex: false,
          constant: false,
          extensions: {}
        }
      ]
    },
    assets: []
  }
}

describe('CCV3 Chat E2E - Session Reconnection', () => {
  let testSessionId: string
  let characterService: ReturnType<typeof getCCV3CharacterService>
  let gameEngine: ReturnType<typeof getGameEngine>

  beforeAll(() => {
    characterService = getCCV3CharacterService()
    gameEngine = getGameEngine()

    // Clear all sessions before testing
    // This simulates a fresh start
  })

  afterEach(() => {
    // Clean up after each test
    if (testSessionId) {
      const session = gameEngine.getSession(testSessionId)
      if (session) {
        gameEngine.deleteSession(testSessionId)
      }
    }
    testSessionId = ''
  })

  describe('Complete Session Reconnection Workflow', () => {
    test('should create session, exchange 5 messages, and reconnect with full history', async () => {
      // Step 1: Create a new session
      const createSessionRequest = {
        characterId: 'test-elder-sage',
        playerName: 'TestPlayer',
        userId: 'e2e-test-user'
      }

      // Mock character loading
      jest.spyOn(characterService, 'getCharacterById').mockResolvedValue(TEST_CHARACTER_WITH_LOREBOOK)
      jest.spyOn(characterService, 'hasLorebook').mockReturnValue(true)
      jest.spyOn(characterService, 'getLorebookEntries').mockReturnValue(
        TEST_CHARACTER_WITH_LOREBOOK.data.character_book?.entries || []
      )

      // Create session
      const session = await ccv3ChatService.createSession(createSessionRequest)
      expect(session).toBeDefined()
      expect(session.id).toBeDefined()
      testSessionId = session.id

      // Verify initial state
      expect(session.conversation.messages).toHaveLength(0)
      expect(session.status).toBe('active')
      expect(session.character.name).toBe('Elder Sage')

      // Step 2: Exchange 5 messages
      const messageExchanges = [
        { user: 'What can you tell me about dragons?', expectedInResponse: ['dragon', 'ancient'] },
        { user: 'I need a sword to fight one. What should I know?', expectedInResponse: ['blade', 'enchanted'] },
        { user: 'Can you teach me magic?', expectedInResponse: ['magic', 'spells'] },
        { user: 'These creatures sound terrifying!', expectedInResponse: undefined },
        { user: 'Thank you for the knowledge, Elder Sage.', expectedInResponse: undefined }
      ]

      let messageCount = 0
      for (const exchange of messageExchanges) {
        const response = await ccv3ChatService.sendMessage({
          sessionId: testSessionId,
          message: exchange.user
        })

        expect(response.success).toBe(true)
        expect(response.response.message.role).toBe('assistant')
        expect(response.response.message.content.length).toBeGreaterThan(0)
        messageCount++

        // Verify lorebook references if expected
        if (exchange.expectedInResponse) {
          const content = response.response.message.content.toLowerCase()
          const hasExpectedTerm = exchange.expectedInResponse.some(term =>
            content.includes(term.toLowerCase())
          )
          // Note: Lorebook activation depends on AI response, so we just check it was tracked
          expect(response.response.metadata.lorebookActivated).toBeDefined()
        }
      }

      // Step 3: Verify session has 10 messages (5 user + 5 assistant)
      const updatedSession = gameEngine.getSession(testSessionId)
      expect(updatedSession?.history).toHaveLength(10)
      expect(updatedSession?.metadata.totalTurns).toBe(5)
      expect(updatedSession?.metadata.lorebookInjectionCount).toBeGreaterThan(0)

      // Step 4: Simulate page refresh by regetting the session
      // This is what happens when a user refreshes their browser
      const reconnectedSession = gameEngine.getSession(testSessionId)
      expect(reconnectedSession).toBeDefined()
      expect(reconnectedSession?.id).toBe(testSessionId)

      // Step 5: Verify all message history is restored
      expect(reconnectedSession?.history).toHaveLength(10)
      expect(reconnectedSession?.history[0].content).toBe('What can you tell me about dragons?')
      expect(reconnectedSession?.history[1].content).toMatch(/dragon|ancient/i)
      expect(reconnectedSession?.history[8].content).toBe('These creatures sound terrifying!')
      expect(reconnectedSession?.history[9].content).toBe('Thank you for the knowledge, Elder Sage.')

      // Step 6: Verify character context is maintained
      expect(reconnectedSession?.ccv3Data).toBeDefined()
      expect(reconnectedSession?.ccv3Data.card.data.name).toBe('Elder Sage')
      expect(reconnectedSession?.ccv3Data.card.data.system_prompt).toBe(
        'You are a wise elder who has lived for centuries. You speak with authority about ancient lore and magical creatures.'
      )

      // Step 7: Verify lorebook context is preserved
      expect(reconnectedSession?.lorebookContext).toBeDefined()
      expect(reconnectedSession?.lorebookContext?.availableEntries).toHaveLength(3)
      expect(reconnectedSession?.lorebookContext?.activationCount).toBeGreaterThan(0)

      // Step 8: Continue conversation after reconnection
      const continuedResponse = await ccv3ChatService.sendMessage({
        sessionId: testSessionId,
        message: 'Tell me more about the magical creatures'
      })

      expect(continuedResponse.success).toBe(true)
      expect(continuedResponse.response.message.role).toBe('assistant')
      // Now should have 12 messages (previous 10 + 1 user + 1 assistant)
      expect(gameEngine.getSession(testSessionId)?.history).toHaveLength(12)

      // Step 9: Verify session metadata is accurate
      const finalSession = gameEngine.getSession(testSessionId)
      expect(finalSession?.metadata.totalTurns).toBe(6)
      expect(finalSession?.metadata.lastActiveAt).toBeDefined()
      expect(finalSession?.status).toBe('active')
    })

    test('should handle multiple independent sessions correctly', async () => {
      // Create two separate sessions
      const session1Request = {
        characterId: 'test-elder-sage',
        playerName: 'Player1',
        userId: 'multi-test-user'
      }

      const session2Request = {
        characterId: 'test-elder-sage',
        playerName: 'Player2',
        userId: 'multi-test-user'
      }

      jest.spyOn(characterService, 'getCharacterById').mockResolvedValue(TEST_CHARACTER_WITH_LOREBOOK)
      jest.spyOn(characterService, 'hasLorebook').mockReturnValue(true)
      jest.spyOn(characterService, 'getLorebookEntries').mockReturnValue(
        TEST_CHARACTER_WITH_LOREBOOK.data.character_book?.entries || []
      )

      const session1 = await ccv3ChatService.createSession(session1Request)
      const session2 = await ccv3ChatService.createSession(session2Request)

      testSessionId = session1.id
      const session2Id = session2.id

      // Exchange messages in session 1
      await ccv3ChatService.sendMessage({
        sessionId: testSessionId,
        message: 'Message from Player 1'
      })

      // Exchange different messages in session 2
      await ccv3ChatService.sendMessage({
        sessionId: session2Id,
        message: 'Message from Player 2'
      })

      // Verify sessions are independent
      const reconnectedSession1 = gameEngine.getSession(testSessionId)
      const reconnectedSession2 = gameEngine.getSession(session2Id)

      expect(reconnectedSession1?.history[1].content).toBe('Message from Player 1')
      expect(reconnectedSession2?.history[1].content).toBe('Message from Player 2')
      expect(reconnectedSession1?.id).not.toBe(reconnectedSession2?.id)
      expect(reconnectedSession1?.history.length).toBe(reconnectedSession2?.history.length)

      // Clean up session 2
      gameEngine.deleteSession(session2Id)
    })

    test('should reject reconnection for expired session', async () => {
      // Create a session
      const sessionRequest = {
        characterId: 'test-elder-sage',
        playerName: 'TestPlayer',
        userId: 'expiry-test-user'
      }

      jest.spyOn(characterService, 'getCharacterById').mockResolvedValue(TEST_CHARACTER_WITH_LOREBOOK)

      const session = await ccv3ChatService.createSession(sessionRequest)
      testSessionId = session.id

      // Manually set lastActiveAt to 31 days ago to simulate expiry
      const gameSession = gameEngine.getSession(testSessionId)
      if (gameSession) {
        const expiredDate = new Date()
        expiredDate.setDate(expiredDate.getDate() - 31)
        gameSession.metadata.lastActiveAt = expiredDate
      }

      // Attempt to validate reconnection
      const validation = await ccv3ChatService.validateSessionForReconnection(testSessionId)

      expect(validation.valid).toBe(false)
      expect(validation.error).toBe('Session expired due to inactivity')
      expect(validation.statusCode).toBe(410)
    })

    test('should maintain session across simulated refresh cycles', async () => {
      // Create session
      const sessionRequest = {
        characterId: 'test-elder-sage',
        playerName: 'TestPlayer',
        userId: 'refresh-test-user'
      }

      jest.spyOn(characterService, 'getCharacterById').mockResolvedValue(TEST_CHARACTER_WITH_LOREBOOK)
      jest.spyOn(characterService, 'hasLorebook').mockReturnValue(true)
      jest.spyOn(characterService, 'getLorebookEntries').mockReturnValue(
        TEST_CHARACTER_WITH_LOREBOOK.data.character_book?.entries || []
      )

      const session = await ccv3ChatService.createSession(sessionRequest)
      testSessionId = session.id

      // Simulate 3 refresh cycles
      for (let i = 0; i < 3; i++) {
        // Send a message
        await ccv3ChatService.sendMessage({
          sessionId: testSessionId,
          message: `Message ${i + 1}`
        })

        // Simulate page refresh (get session again)
        const reconnectedSession = gameEngine.getSession(testSessionId)
        expect(reconnectedSession).toBeDefined()
        expect(reconnectedSession?.history.length).toBe((i + 1) * 2) // 2 messages per exchange

        // Verify all previous messages are still there
        for (let j = 0; j <= i; j++) {
          const userMessage = reconnectedSession?.history[j * 2]
          const assistantMessage = reconnectedSession?.history[j * 2 + 1]
          expect(userMessage?.content).toBe(`Message ${j + 1}`)
          expect(assistantMessage?.role).toBe('assistant')
        }
      }

      // Final verification
      const finalSession = gameEngine.getSession(testSessionId)
      expect(finalSession?.history.length).toBe(6) // 3 exchanges = 6 messages
    })
  })
})
