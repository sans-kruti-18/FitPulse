// Run with: node --test .github/scripts/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { findServices, displayName } = require('./find-services.js');

test('displayName turns folder names into readable service names', () => {
  assert.strictEqual(displayName('userservice'), 'User service');
  assert.strictEqual(displayName('activityservice'), 'Activity service');
  assert.strictEqual(displayName('ai-service'), 'Ai service');
  assert.strictEqual(displayName('gateway'), 'Gateway service');
});

test('findServices lists folders with a pom.xml and reads their settings', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'svc-'));
  const write = (p, s) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), s); };
  write('userservice/pom.xml', '<java.version>25</java.version><artifactId>spotless-maven-plugin</artifactId><artifactId>jacoco-maven-plugin</artifactId>');
  write('activityservice/pom.xml', '<properties><java.version> 21 </java.version></properties>');
  write('postman/collection.json', '{}');
  write('.github/pom.xml', 'hidden folders are skipped');
  write('README.md', '');

  assert.deepStrictEqual(findServices(root), [
    { folder: 'activityservice', name: 'Activity service', java: '21', spotless: false, jacoco: false },
    { folder: 'userservice', name: 'User service', java: '25', spotless: true, jacoco: true },
  ]);
});
