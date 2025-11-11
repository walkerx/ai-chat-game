/**
 * Debug lorebook matching
 */

import { CharacterService } from './src/lib/character/service';
import { createLorebookUpdater } from './src/lib/character/ccv3/lorebook';
import { ConversationManager } from './src/lib/conversation/manager';

async function testLorebookMatching() {
  console.log('=== Testing Lorebook Matching ===\n');

  // Create services
  const characterService = new CharacterService();
  const conversationManager = new ConversationManager();

  // Load character
  const characterResult = await characterService.loadCharacter('Idol-Project-X');
  if (!characterResult.success) {
    console.error('Failed to load character:', characterResult.error);
    return;
  }

  const character = characterResult.data;
  if (!character?.data) {
    console.error('Character data is undefined');
    return;
  }
  console.log('✅ Character loaded:', character.data.name);
  console.log('   Lorebook entries:', character.data.character_book?.entries.length || 0);

  // Create a session
  const sessionResult = await conversationManager.createSession({
    characterId: 'Idol-Project-X',
    playerName: 'TestUser',
    userId: 'test-user'
  });

  if (!sessionResult.success) {
    console.error('Failed to create session:', sessionResult.error);
    return;
  }

  const session = sessionResult.data;
  if (!session) {
    console.error('Session is undefined');
    return;
  }
  console.log('✅ Session created:', session.id);
  console.log('   Available lorebook entries:', session.lorebookContext?.availableEntries?.length || 0);

  // Check entries
  const availableEntries = session.lorebookContext?.availableEntries || [];
  const constantEntries = availableEntries.filter(
    (e: any) => e.constant === true && e.enabled === true
  );
  console.log('   Constant & enabled entries:', constantEntries.length);
  console.log('\n   Details:');
  constantEntries.forEach((e: any, idx: number) => {
    console.log(`     ${idx + 1}. [ID: ${e.id}] ${e.comment || 'No comment'}`);
    console.log(`        use_regex: ${e.use_regex}, content length: ${e.content.length}`);
  });

  // Test lorebook matching
  const matchingContext = {
    turnCount: 1,
    messageHistory: ['user: 开启随机事件', 'assistant: 好的，触发随机事件'],
    scanDepth: 3,
    recursiveScanning: false
  };

  const updater = createLorebookUpdater();
  const lorebookResult = await updater.update(
    availableEntries,
    matchingContext
  );

  console.log('\n=== Lorebook Matching Result ===');
  console.log('Total entries:', availableEntries.length);
  console.log('Matched entries:', lorebookResult.entries.length);
  console.log('Token usage:', `${lorebookResult.totalTokens}/${lorebookResult.metadata.budgetLimit}`);

  if (lorebookResult.entries.length > 0) {
    console.log('\nMatched entries:');
    lorebookResult.entries.forEach((e, idx) => {
      console.log(`  ${idx + 1}. [ID: ${e.entry.id}] ${e.entry.comment || 'No comment'}`);
      console.log(`     Constant: ${e.entry.constant}, Enabled: ${e.entry.enabled}`);
      console.log(`     Matches: ${e.matches}, Score: ${e.score}`);
      console.log(`     Content preview: ${e.entry.content.substring(0, 50)}...`);
    });
  } else {
    console.log('\n❌ No entries matched!');
  }

  console.log('\n=== Done ===');
}

testLorebookMatching().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
