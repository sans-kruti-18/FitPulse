// Builds CHANGELOG.md entries for merged pull requests.
// Used by .github/workflows/changelog.yml; the pure helpers are exported for tests and backfills.

const HEADER = `# Changelog

All notable changes to FitPulse, newest first. An entry is added automatically when a pull
request is merged into \`main\` (see \`.github/workflows/changelog.yml\`). Edit an entry by hand
if it needs more context; the workflow never rewrites existing entries.
`;

// Branch prefix (fix/, feature/, ...) or title prefix (fix:, docs:, ...) → entry type.
const TYPES = [
  [/^(feat|feature)\b/i, 'Added'],
  [/^(fix|bugfix|hotfix)\b/i, 'Fixed'],
  [/^(test|tests)\b/i, 'Tests'],
  [/^(ci|build)\b/i, 'CI'],
  [/^(docs?)\b/i, 'Docs'],
  [/^(chore|refactor)\b/i, 'Changed'],
];

function entryType(branch, title) {
  for (const [re, type] of TYPES) if (re.test(branch || '') || re.test(title || '')) return type;
  return 'Changed';
}

// Issue numbers the PR body closes with GitHub's keywords ("Closes #3", "fixes #12", ...).
// Like GitHub, keywords inside code blocks, inline code and HTML comments don't count.
function closedIssues(body) {
  const nums = new Set();
  const prose = (body || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[^\n]*$|(?![\s\S]))/gm, ' ')
    .replace(/(`+)[\s\S]*?\1/g, ' ');
  const re = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)\b/gi;
  for (const m of prose.matchAll(re)) nums.add(Number(m[1]));
  return [...nums].sort((a, b) => a - b);
}

// Top-level areas a PR touched: folders end in "/", e.g. [".github/", "README.md", "userservice/"].
function areas(files) {
  const set = new Set(files.map(f => (f.includes('/') ? f.split('/')[0] + '/' : f)));
  return [...set].sort();
}

const oneLine = s => String(s || '').replace(/\s+/g, ' ').trim();

function buildEntry({ number, title, url, author, branch, issues, files }) {
  const lines = [`- **${entryType(branch, title)}:** ${oneLine(title)} ([#${number}](${url})) by @${author}`];
  if (issues.length) {
    for (const i of issues) lines.push(`  - Closes #${i.number}: ${oneLine(i.title)}`);
  }
  const touched = areas(files);
  if (touched.length) lines.push(`  - Touches ${touched.map(a => '`' + a + '`').join(', ')} (${files.length} file${files.length === 1 ? '' : 's'})`);
  return lines.join('\n');
}

// Inserts an entry under "## <date>", creating the heading (newest first) if needed.
// Returns the changelog unchanged when the PR is already listed.
function insertEntry(changelog, date, number, entry) {
  let text = changelog && changelog.trim() ? changelog : HEADER;
  if (new RegExp(`\\(\\[#${number}\\]\\(`).test(text)) return text;
  const heading = `## ${date}`;
  const at = text.indexOf(`\n${heading}\n`);
  if (at !== -1) {
    const pos = at + heading.length + 2;
    return text.slice(0, pos) + '\n' + entry + '\n' + text.slice(pos).replace(/^\n/, '');
  }
  const firstSection = text.search(/\n## /);
  const block = `\n${heading}\n\n${entry}\n`;
  if (firstSection === -1) return text.replace(/\n*$/, '\n') + block;
  return text.slice(0, firstSection) + '\n' + block + text.slice(firstSection);
}

// Entry point for actions/github-script.
async function run({ github, context, core }) {
  const fs = require('fs');
  const pr = context.payload.pull_request;
  const { owner, repo } = context.repo;

  const files = (await github.paginate(github.rest.pulls.listFiles, { owner, repo, pull_number: pr.number, per_page: 100 })).map(f => f.filename);
  const issues = [];
  for (const n of closedIssues(pr.body)) {
    try {
      const { data } = await github.rest.issues.get({ owner, repo, issue_number: n });
      if (!data.pull_request) issues.push({ number: n, title: data.title });
    } catch (e) {
      core.warning(`Could not read issue #${n}: ${e.message}`);
    }
  }

  const entry = buildEntry({ number: pr.number, title: pr.title, url: pr.html_url, author: pr.user.login, branch: pr.head.ref, issues, files });
  const date = pr.merged_at.slice(0, 10); // UTC date of the merge
  const path = 'CHANGELOG.md';
  const before = fs.existsSync(path) ? fs.readFileSync(path, 'utf8') : '';
  const after = insertEntry(before, date, pr.number, entry);
  if (after === before) {
    core.info(`#${pr.number} is already in ${path}`);
    return;
  }
  fs.writeFileSync(path, after);
  core.info(`Added #${pr.number} to ${path}:\n${entry}`);
}

module.exports = { run, buildEntry, insertEntry, closedIssues, entryType, areas, HEADER };
