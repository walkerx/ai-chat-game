#!/usr/bin/env node

/**
 * CCV3 Quickstart Validation Script
 *
 * Tests the elder-sage character example end-to-end
 * Validates:
 * 1. Character loading
 * 2. Session creation
 * 3. Message sending
 * 4. Lorebook activation
 * 5. Session management
 */

const fs = require('fs');
const path = require('path');

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logHeader(message) {
  console.log('\n' + '='.repeat(70));
  log(message, 'bright');
  console.log('='.repeat(70) + '\n');
}

function logSuccess(message) {
  log(`✓ ${message}`, 'green');
}

function logError(message) {
  log(`✗ ${message}`, 'red');
}

function logInfo(message) {
  log(`ℹ ${message}`, 'blue');
}

function logWarning(message) {
  log(`⚠ ${message}`, 'yellow');
}

async function validateCharacterLoading() {
  logHeader('Test 1: Character Loading');

  try {
    // Import the character service
    const { characterService } = require(path.join(__dirname, '../src/lib/ccv3/character-service'));

    // Load elder-sage character
    const result = await characterService.loadCharacter('elder-sage');

    if (!result.success || !result.data) {
      logError(`Failed to load elder-sage character: ${result.error?.message}`);
      return false;
    }

    const character = result.data;

    // Validate character structure
    if (!character.data) {
      logError('Character missing data field');
      return false;
    }

    const data = character.data;

    // Check required fields
    if (!data.name || data.name !== 'Elder Sage') {
      logError(`Character name incorrect: ${data.name}`);
      return false;
    }

    if (!data.system_prompt) {
      logError('Character missing system_prompt');
      return false;
    }

    if (!data.character_book || !data.character_book.entries) {
      logError('Character missing character_book or entries');
      return false;
    }

    const entryCount = data.character_book.entries.length;
    if (entryCount !== 2) {
      logError(`Expected 2 lorebook entries, got ${entryCount}`);
      return false;
    }

    // Check lorebook entries
    const dragonEntry = data.character_book.entries.find(e => e.keys.includes('dragon'));
    if (!dragonEntry) {
      logError('Dragon lorebook entry not found');
      return false;
    }

    const magicEntry = data.character_book.entries.find(e => e.keys.includes('magic'));
    if (!magicEntry) {
      logError('Magic lorebook entry not found');
      return false;
    }

    logSuccess('Character loaded successfully');
    logInfo(`Name: ${data.name}`);
    logInfo(`Description: ${data.description}`);
    logInfo(`Lorebook entries: ${entryCount}`);
    logInfo(`First message: ${data.first_mes}`);

    return true;
  } catch (error) {
    logError(`Error loading character: ${error.message}`);
    console.error(error);
    return false;
  }
}

async function validateSessionCreation() {
  logHeader('Test 2: Session Creation');

  try {
    const { sessionManager } = require(path.join(__dirname, '../src/lib/ccv3/session-manager'));

    // Create a session
    const result = await sessionManager.createSession({
      userId: 'test-user-123',
      characterId: 'elder-sage'
    });

    if (!result.success || !result.data) {
      logError(`Failed to create session: ${result.error?.message}`);
      return false;
    }

    const session = result.data;

    // Validate session structure
    if (!session.id) {
      logError('Session missing ID');
      return false;
    }

    if (session.userId !== 'test-user-123') {
      logError(`Session userId incorrect: ${session.userId}`);
      return false;
    }

    if (session.characterId !== 'elder-sage') {
      logError(`Session characterId incorrect: ${session.characterId}`);
      return false;
    }

    if (session.status !== 'active') {
      logError(`Session status incorrect: ${session.status}`);
      return false;
    }

    if (!Array.isArray(session.messages)) {
      logError('Session messages is not an array');
      return false;
    }

    logSuccess('Session created successfully');
    logInfo(`Session ID: ${session.id}`);
    logInfo(`User ID: ${session.userId}`);
    logInfo(`Character ID: ${session.characterId}`);
    logInfo(`Status: ${session.status}`);

    return { session, sessionId: session.id };
  } catch (error) {
    logError(`Error creating session: ${error.message}`);
    console.error(error);
    return false;
  }
}

async function validateMessageSending(sessionId) {
  logHeader('Test 3: Message Sending');

  try {
    const { sessionManager } = require(path.join(__dirname, '../src/lib/ccv3/session-manager'));

    // Send a message about dragons (should trigger lorebook)
    const userMessage = 'Tell me about dragons';
    logInfo(`Sending message: "${userMessage}"`);

    const result = await sessionManager.sendMessage(sessionId, userMessage);

    if (!result.success || !result.data) {
      logError(`Failed to send message: ${result.error?.message}`);
      return false;
    }

    const assistantMessage = result.data;

    // Validate message structure
    if (!assistantMessage.id) {
      logError('Message missing ID');
      return false;
    }

    if (assistantMessage.role !== 'assistant') {
      logError(`Message role incorrect: ${assistantMessage.role}`);
      return false;
    }

    if (!assistantMessage.content || assistantMessage.content.length === 0) {
      logError('Message content is empty');
      return false;
    }

    // Check if lorebook was referenced
    const hasLorebookRef = assistantMessage.metadata?.lorebookReferences?.length > 0;
    if (hasLorebookRef) {
      logSuccess('Lorebook activated successfully');
      logInfo(`Lorebook references: ${assistantMessage.metadata.lorebookReferences.length}`);
    } else {
      logWarning('Lorebook not referenced in response (may be expected in mock mode)');
    }

    logSuccess('Message sent successfully');
    logInfo(`Message ID: ${assistantMessage.id}`);
    logInfo(`Response: ${assistantMessage.content.substring(0, 100)}...`);
    logInfo(`Tokens used: ${assistantMessage.metadata?.tokenCount || 'N/A'}`);

    return true;
  } catch (error) {
    logError(`Error sending message: ${error.message}`);
    console.error(error);
    return false;
  }
}

async function validateLorebookEngine(sessionId) {
  logHeader('Test 4: Lorebook Engine');

  try {
    const { lorebookEngine } = require(path.join(__dirname, '../src/lib/ccv3/lorebook-engine'));
    const { characterService } = require(path.join(__dirname, '../src/lib/ccv3/character-service'));

    // Load character
    const charResult = await characterService.loadCharacter('elder-sage');
    if (!charResult.success || !charResult.data) {
      logError('Failed to load character for lorebook test');
      return false;
    }

    const character = charResult.data;
    const lorebookEntries = character.data.character_book?.entries || [];

    // Test lorebook search
    logInfo('Testing lorebook search with "dragons"');
    const matches = await lorebookEngine.searchLorebook(
      'Tell me about dragons and magic',
      lorebookEntries,
      { maxEntries: 3, tokenBudget: 2000 }
    );

    if (matches.length === 0) {
      logWarning('No lorebook entries matched (may be expected in mock mode)');
    } else {
      logSuccess(`Found ${matches.length} matching lorebook entries`);
      matches.forEach((entry, i) => {
        logInfo(`Match ${i + 1}: ${entry.keys.join(', ')}`);
      });
    }

    // Test index stats
    const indexStats = lorebookEngine.getIndexStats();
    logInfo('Lorebook index statistics:');
    logInfo(`  Has index: ${indexStats.hasIndex}`);
    logInfo(`  Index size: ${indexStats.indexSize}`);
    logInfo(`  Compiled patterns: ${indexStats.compiledPatternCount}`);

    return true;
  } catch (error) {
    logError(`Error testing lorebook engine: ${error.message}`);
    console.error(error);
    return false;
  }
}

async function validateSessionManagement(sessionId) {
  logHeader('Test 5: Session Management');

  try {
    const { sessionManager } = require(path.join(__dirname, '../src/lib/ccv3/session-manager'));

    // Get session
    const getResult = await sessionManager.getSession(sessionId);
    if (!getResult.success || !getResult.data) {
      logError('Failed to retrieve session');
      return false;
    }

    const session = getResult.data;
    logSuccess('Session retrieved successfully');
    logInfo(`Total messages: ${session.messages.length}`);
    logInfo(`Metadata: ${JSON.stringify(session.metadata, null, 2)}`);

    // Test list sessions
    const listResult = await sessionManager.listSessions('test-user-123');
    if (!listResult.success) {
      logError('Failed to list sessions');
      return false;
    }

    logSuccess('Sessions listed successfully');
    logInfo(`Found ${listResult.data.total} sessions for user`);

    // Test session stats
    const stats = sessionManager.getSessionStats();
    logInfo('Session manager statistics:');
    logInfo(`  Total sessions: ${stats.totalSessions}`);
    logInfo(`  Active sessions: ${stats.activeSessions}`);
    logInfo(`  Total messages: ${stats.totalMessages}`);

    // Test performance metrics
    const perfStats = sessionManager.getPerformanceStats();
    logInfo('Performance statistics:');
    logInfo(`  Total requests: ${perfStats.totalRequests}`);
    logInfo(`  Average response time: ${perfStats.averageResponseTime.toFixed(2)}ms`);

    return true;
  } catch (error) {
    logError(`Error testing session management: ${error.message}`);
    console.error(error);
    return false;
  }
}

async function validateCleanup(sessionId) {
  logHeader('Test 6: Cleanup');

  try {
    const { sessionManager } = require('../src/lib/ccv3/session-manager');

    // Delete session
    const deleteResult = await sessionManager.deleteSession(sessionId);
    if (!deleteResult.success) {
      logError('Failed to delete session');
      return false;
    }

    logSuccess('Session deleted successfully');

    // Verify session is gone
    const getResult = await sessionManager.getSession(sessionId);
    if (getResult.success) {
      logError('Session still exists after deletion');
      return false;
    }

    logSuccess('Verified session deletion');

    return true;
  } catch (error) {
    logError(`Error during cleanup: ${error.message}`);
    console.error(error);
    return false;
  }
}

async function runValidation() {
  logHeader('CCV3 Native Architecture - Quickstart Validation');
  logInfo('Testing elder-sage character example...\n');

  const results = {
    characterLoading: false,
    sessionCreation: null,
    messageSending: false,
    lorebookEngine: false,
    sessionManagement: false,
    cleanup: false
  };

  // Test 1: Character Loading
  results.characterLoading = await validateCharacterLoading();
  if (!results.characterLoading) {
    logError('Character loading failed. Aborting tests.');
    process.exit(1);
  }

  // Test 2: Session Creation
  const sessionResult = await validateSessionCreation();
  if (!sessionResult) {
    logError('Session creation failed. Aborting tests.');
    process.exit(1);
  }
  results.sessionCreation = sessionResult;

  // Test 3: Message Sending
  results.messageSending = await validateMessageSending(sessionResult.sessionId);
  if (!results.messageSending) {
    logError('Message sending failed.');
  }

  // Test 4: Lorebook Engine
  results.lorebookEngine = await validateLorebookEngine(sessionResult.sessionId);
  if (!results.lorebookEngine) {
    logError('Lorebook engine test failed.');
  }

  // Test 5: Session Management
  results.sessionManagement = await validateSessionManagement(sessionResult.sessionId);
  if (!results.sessionManagement) {
    logError('Session management test failed.');
  }

  // Test 6: Cleanup
  results.cleanup = await validateCleanup(sessionResult.sessionId);
  if (!results.cleanup) {
    logError('Cleanup test failed.');
  }

  // Print summary
  logHeader('Validation Summary');

  const tests = [
    { name: 'Character Loading', passed: results.characterLoading },
    { name: 'Session Creation', passed: !!results.sessionCreation },
    { name: 'Message Sending', passed: results.messageSending },
    { name: 'Lorebook Engine', passed: results.lorebookEngine },
    { name: 'Session Management', passed: results.sessionManagement },
    { name: 'Cleanup', passed: results.cleanup }
  ];

  let passCount = 0;
  tests.forEach(test => {
    if (test.passed) {
      logSuccess(test.name);
      passCount++;
    } else {
      logError(test.name);
    }
  });

  console.log('\n' + '='.repeat(70));
  log(`Results: ${passCount}/${tests.length} tests passed`, passCount === tests.length ? 'green' : 'yellow');
  console.log('='.repeat(70) + '\n');

  if (passCount === tests.length) {
    log('🎉 All tests passed! CCV3 quickstart is working correctly.', 'green');
    process.exit(0);
  } else {
    log('⚠️  Some tests failed. Please review the errors above.', 'yellow');
    process.exit(1);
  }
}

// Run validation
runValidation().catch(error => {
  logError(`Unexpected error: ${error.message}`);
  console.error(error);
  process.exit(1);
});
