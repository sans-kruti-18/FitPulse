// Run with: node --test .github/scripts/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { parseCsv, buildComment, changedFilesCoverage, unmeasuredFolders, marker, LEGACY_MARKER } = require('./coverage.js');

const CSV = `GROUP,PACKAGE,CLASS,INSTRUCTION_MISSED,INSTRUCTION_COVERED,BRANCH_MISSED,BRANCH_COVERED,LINE_MISSED,LINE_COVERED,COMPLEXITY_MISSED,COMPLEXITY_COVERED,METHOD_MISSED,METHOD_COVERED
userservice,com.fitness.userservice.service,UserService,0,90,0,2,1,19,0,8,0,7
userservice,com.fitness.userservice.controller,UserController,0,20,0,0,0,3,0,3,0,3
userservice,com.fitness.userservice.service,UserService.Inner,0,5,0,0,2,0,0,1,0,1
`;
const SERVICE_FILE = 'userservice/src/main/java/com/fitness/userservice/service/UserService.java';

test('parseCsv reads line counts', () => {
  const rows = parseCsv(CSV);
  assert.strictEqual(rows.length, 3);
  assert.deepStrictEqual(rows[0].lines, [19, 20]);
});

test('changedFilesCoverage groups nested classes into their file, lowest first', () => {
  const rows = parseCsv(CSV);
  const files = changedFilesCoverage(rows, [SERVICE_FILE, 'userservice/src/main/java/com/fitness/userservice/controller/UserController.java', 'README.md'], 'userservice');
  assert.deepStrictEqual(files, [
    { name: 'UserService.java', lines: [19, 22] },
    { name: 'UserController.java', lines: [3, 3] },
  ]);
});

test('unmeasuredFolders finds other services the PR changes', () => {
  assert.deepStrictEqual(unmeasuredFolders(['activityservice/src/main/java/A.java', 'userservice/src/main/java/B.java', 'README.md'], 'userservice'), ['activityservice']);
});

test('passing comment explains the number in plain words', () => {
  const body = buildComment(parseCsv(CSV), { minimum: 80, changedFiles: [SERVICE_FILE] });
  assert.ok(body.startsWith(marker('userservice') + '\n'));
  assert.match(body, /### ✅ User service: tests cover 88% of the code/); // 22 of 25
  assert.match(body, /22 of 25 lines of code in `userservice\/` run when the tests run\. The minimum is 80%, so this check passes\./);
  assert.match(body, /\| `UserService\.java` \| ✅ 19 of 22 \(86%\) \|/);
  assert.ok(!/Branches|Covered|artifact/.test(body), 'no jargon');
});

test('failing comment says the build fails and marks weak files', () => {
  const body = buildComment(parseCsv(CSV), { minimum: 90, changedFiles: [SERVICE_FILE] });
  assert.match(body, /### ❌ User service: tests cover only 88% of the code/);
  assert.match(body, /\*\*the build fails\*\*/);
  assert.match(body, /⚠️ 19 of 22 \(86%\)/);
});

test('a PR that only changes another service says that service is not measured', () => {
  const body = buildComment(parseCsv(CSV), { changedFiles: ['activityservice/src/main/java/com/x/Activity.java'] });
  assert.match(body, /doesn't change any user service code/);
  assert.match(body, /\*\*Not measured:\*\* this PR changes `activityservice\/`, which doesn't have a coverage report yet/);
});

test('percentages are never rounded up past the minimum', () => {
  const csv = CSV.split('\n')[0] + '\nu,p,C,0,0,0,0,1,4,0,0,0,0\n'.replace('1,4', '204,796'); // 79.6%
  const body = buildComment(parseCsv(csv), { minimum: 80 });
  assert.match(body, /only 79% of the code/);
});

test('each service gets its own comment marker, distinct from the old shared one', () => {
  assert.strictEqual(marker('userservice'), '<!-- coverage-report:userservice -->');
  assert.notStrictEqual(marker('userservice'), marker('activityservice'));
  assert.ok(!marker('userservice').startsWith(LEGACY_MARKER + '\n'), 'old and new markers do not match each other');
  const body = buildComment(parseCsv(CSV), { service: 'Activity service', folder: 'activityservice', runUrl: 'https://example/run' });
  assert.ok(body.startsWith(marker('activityservice')));
  assert.match(body, /### ✅ Activity service: tests cover/);
  assert.match(body, /download \*\*coverage-report-activityservice\*\*/);
});
