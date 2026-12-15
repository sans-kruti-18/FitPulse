// Run with: node --test .github/scripts/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { buildEntry, insertEntry, closedIssues, entryType, areas, HEADER } = require('./changelog.js');

test('closedIssues finds GitHub closing keywords only', () => {
  assert.deepStrictEqual(closedIssues('Closes #2, fixes #10 and resolved #3. See #99. (closes #2)'), [2, 3, 10]);
  assert.deepStrictEqual(closedIssues('**Fix**: closes: #7'), [7]);
  assert.deepStrictEqual(closedIssues(null), []);
});

test('closedIssues ignores keywords in code and comments', () => {
  const body = 'Closes #5\n\n```markdown\n  - Closes #2: example\n```\n\nUse `Fixes #8` to link.\n<!-- fixes #9 -->\n~~~\nresolves #4\n~~~\nFixes #6';
  assert.deepStrictEqual(closedIssues(body), [5, 6]);
  assert.deepStrictEqual(closedIssues('Text\n```\nCloses #3 in an unclosed fence'), []);
});

test('entryType reads the branch prefix, then the title', () => {
  assert.strictEqual(entryType('fix/userservice-review-issues', 'x'), 'Fixed');
  assert.strictEqual(entryType('feature/login', 'x'), 'Added');
  assert.strictEqual(entryType('patch-1', 'docs: typo'), 'Docs');
  assert.strictEqual(entryType('ci/run-build', 'x'), 'CI');
  assert.strictEqual(entryType('random', 'Something'), 'Changed');
});

test('areas lists folders with a slash and root files as-is', () => {
  assert.deepStrictEqual(areas(['userservice/pom.xml', 'userservice/a/B.java', 'README.md', '.github/workflows/x.yml']), ['.github/', 'README.md', 'userservice/']);
});

test('buildEntry formats one entry', () => {
  const e = buildEntry({ number: 12, title: 'Fix hashing\n and errors', url: 'https://x/pull/12', author: 'dev', branch: 'fix/a',
    issues: [{ number: 2, title: 'Plain passwords' }, { number: 4, title: '500s' }], files: ['userservice/a', 'userservice/b'] });
  assert.strictEqual(e, [
    '- **Fixed:** Fix hashing and errors ([#12](https://x/pull/12)) by @dev',
    '  - Closes #2: Plain passwords',
    '  - Closes #4: 500s',
    '  - Touches `userservice/` (2 files)',
  ].join('\n'));
});

test('insertEntry creates the file, groups by date newest first, and skips duplicates', () => {
  let c = insertEntry('', '2026-12-09', 1, '- one ([#1](u))');
  assert.ok(c.startsWith(HEADER));
  assert.match(c, /## 2026-12-09\n\n- one/);

  c = insertEntry(c, '2026-12-09', 2, '- two ([#2](u))');
  assert.match(c, /## 2026-12-09\n\n- two \(\[#2\]\(u\)\)\n- one/, 'newest entry first within a day');

  c = insertEntry(c, '2026-12-10', 3, '- three ([#3](u))');
  assert.ok(c.indexOf('## 2026-12-10') < c.indexOf('## 2026-12-09'), 'newest day first');

  assert.strictEqual(insertEntry(c, '2026-12-10', 3, '- three again ([#3](u))'), c, 'same PR is not added twice');
  assert.strictEqual(insertEntry(c, '2026-12-11', 13, '- x ([#13](u))').includes('([#13]('), true, '#13 is not mistaken for #1 or #3');
});
