// Turns JaCoCo's jacoco.csv into a Markdown coverage summary for pull requests.
// Used by .github/workflows/userservice.yml; the pure helpers are exported for tests.

const MARKER = '<!-- coverage-report -->';

// Parses jacoco.csv rows into { pkg, cls, lines: [covered, total], branches: [covered, total] }.
function parseCsv(csv) {
  const [head, ...rows] = csv.trim().split(/\r?\n/);
  const col = Object.fromEntries(head.split(',').map((h, i) => [h, i]));
  return rows.filter(Boolean).map(r => {
    const c = r.split(',');
    const n = k => Number(c[col[k]]);
    return {
      pkg: c[col.PACKAGE],
      cls: c[col.CLASS],
      lines: [n('LINE_COVERED'), n('LINE_COVERED') + n('LINE_MISSED')],
      branches: [n('BRANCH_COVERED'), n('BRANCH_COVERED') + n('BRANCH_MISSED')],
    };
  });
}

const sum = (rows, key) => rows.reduce((a, r) => [a[0] + r[key][0], a[1] + r[key][1]], [0, 0]);
const pct = ([c, t]) => (t ? (100 * c) / t : 100);
const fmt = p => `${p.toFixed(1)}%`;

// Maps "userservice/src/main/java/com/x/Foo.java" to the class rows JaCoCo reports for it.
function rowsForFiles(rows, files) {
  const wanted = new Set();
  for (const f of files) {
    const m = f.match(/src\/main\/java\/(.+)\/([^/]+)\.java$/);
    if (m) wanted.add(`${m[1].replace(/\//g, '.')}|${m[2]}`);
  }
  // Nested classes (Foo.Bar) belong to Foo.java.
  return rows.filter(r => wanted.has(`${r.pkg}|${r.cls.split('.')[0]}`));
}

function buildComment(rows, { changedFiles = [], minimum = 80, runUrl = '' } = {}) {
  const lines = sum(rows, 'lines');
  const branches = sum(rows, 'branches');
  const ok = pct(lines) >= minimum;
  const out = [
    MARKER,
    `### ${ok ? '✅' : '❌'} Code coverage: ${fmt(pct(lines))} of lines`,
    '',
    `| | Covered | Total | Coverage |`,
    `|---|---:|---:|---:|`,
    `| Lines | ${lines[0]} | ${lines[1]} | **${fmt(pct(lines))}** |`,
    `| Branches | ${branches[0]} | ${branches[1]} | ${fmt(pct(branches))} |`,
    '',
    ok ? `Minimum for lines is ${minimum}%.` : `Below the ${minimum}% minimum for lines: the build fails until tests are added.`,
  ];

  const changed = rowsForFiles(rows, changedFiles);
  if (changed.length) {
    out.push('', '<details open><summary>Classes changed in this PR</summary>', '', '| Class | Lines | Coverage |', '|---|---:|---:|');
    for (const r of [...changed].sort((a, b) => pct(a.lines) - pct(b.lines))) {
      out.push(`| \`${r.cls}\` | ${r.lines[0]}/${r.lines[1]} | ${fmt(pct(r.lines))} |`);
    }
    out.push('', '</details>');
  }
  if (runUrl) out.push('', `Full HTML report: download the **coverage-report** artifact from [this run](${runUrl}).`);
  return out.join('\n');
}

// Entry point for actions/github-script: writes the job summary and creates or updates one PR comment.
async function run({ github, context, core, csvPath, minimum }) {
  const fs = require('fs');
  const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  const runUrl = `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`;
  const pr = context.payload.pull_request;
  let changedFiles = [];
  if (pr) {
    changedFiles = (await github.paginate(github.rest.pulls.listFiles, { ...context.repo, pull_number: pr.number, per_page: 100 })).map(f => f.filename);
  }
  const body = buildComment(rows, { changedFiles, minimum, runUrl });
  await core.summary.addRaw(body).write();
  if (!pr) return;
  try {
    const comments = await github.paginate(github.rest.issues.listComments, { ...context.repo, issue_number: pr.number, per_page: 100 });
    const mine = comments.find(c => c.user.type === 'Bot' && c.body.startsWith(MARKER));
    if (mine) await github.rest.issues.updateComment({ ...context.repo, comment_id: mine.id, body });
    else await github.rest.issues.createComment({ ...context.repo, issue_number: pr.number, body });
  } catch (e) {
    // Pull requests from forks get a read-only token; the job summary still has the report.
    core.warning(`Could not comment on the PR: ${e.message}`);
  }
}

module.exports = { run, parseCsv, buildComment, rowsForFiles, MARKER };
