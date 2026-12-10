// Run with: node --test .github/scripts/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { parseCsv, buildComment, rowsForFiles, MARKER } = require('./coverage.js');

const CSV = `GROUP,PACKAGE,CLASS,INSTRUCTION_MISSED,INSTRUCTION_COVERED,BRANCH_MISSED,BRANCH_COVERED,LINE_MISSED,LINE_COVERED,COMPLEXITY_MISSED,COMPLEXITY_COVERED,METHOD_MISSED,METHOD_COVERED
userservice,com.fitness.userservice.service,UserService,0,90,0,2,1,19,0,8,0,7
userservice,com.fitness.userservice.controller,UserController,0,20,0,0,0,3,0,3,0,3
userservice,com.fitness.userservice.service,UserService.Inner,0,5,0,0,2,0,0,1,0,1
`;

test('parseCsv reads line and branch counts', () => {
  const rows = parseCsv(CSV);
  assert.strictEqual(rows.length, 3);
  assert.deepStrictEqual(rows[0], { pkg: 'com.fitness.userservice.service', cls: 'UserService', lines: [19, 20], branches: [2, 2] });
});

test('rowsForFiles maps changed source files to classes, including nested ones', () => {
  const rows = parseCsv(CSV);
  const hit = rowsForFiles(rows, ['userservice/src/main/java/com/fitness/userservice/service/UserService.java', 'README.md', 'userservice/src/test/java/X.java']);
  assert.deepStrictEqual(hit.map(r => r.cls), ['UserService', 'UserService.Inner']);
});

test('buildComment passes, lists changed classes worst first, and carries the marker', () => {
  const body = buildComment(parseCsv(CSV), { minimum: 80, changedFiles: ['userservice/src/main/java/com/fitness/userservice/service/UserService.java'] });
  assert.ok(body.startsWith(MARKER));
  assert.match(body, /✅ Code coverage: 88\.0% of lines/); // 22 of 25
  assert.match(body, /\| Branches \| 2 \| 2 \| 100\.0% \|/);
  assert.ok(body.indexOf('UserService.Inner') < body.indexOf('`UserService`'), 'lowest coverage first');
  assert.ok(!body.includes('UserController'), 'unchanged classes are not listed');
});

test('buildComment fails below the minimum', () => {
  const body = buildComment(parseCsv(CSV), { minimum: 95 });
  assert.match(body, /❌/);
  assert.match(body, /Below the 95% minimum/);
  assert.ok(!body.includes('<details'), 'no changed-class table without changed files');
});
