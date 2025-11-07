const { JSONParser } = require('./dist/src/lib/ccv3/parsers/index.js');

async function test() {
  const parser = new JSONParser();

  const VALID_CCV3_JSON = JSON.stringify({
    spec: 'chara_card_v3',
    spec_version: '3.0',
    data: {
      name: 'Test Character',
      description: 'A test character for testing',
      personality: 'Friendly and helpful',
      scenario: 'A test scenario',
      first_mes: 'Hello! I am a test character.',
      spec: 'chara_card_v3',
      spec_version: '3.0'
    }
  });

  const result = await parser.parseJSON(VALID_CCV3_JSON);
  console.log('Success:', result.success);
  console.log('Errors:', JSON.stringify(result.errors, null, 2));
  if (result.warnings) {
    console.log('Warnings:', JSON.stringify(result.warnings, null, 2));
  }
}

test().catch(console.error);
