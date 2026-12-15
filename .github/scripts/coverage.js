// Turns JaCoCo's jacoco.csv into a Markdown coverage summary for pull requests.
// Used by .github/workflows/ci.yml; the pure helpers are exported for tests.

// One comment per service: the marker names the folder.
const marker = folder => `<!-- coverage-report:${folder} -->`;
// Comments posted before there was one per service; treated as the user service's.
const LEGACY_MARKER = '<!-- coverage-report -->';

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

const sum = rows => rows.reduce((a, r) => [a[0] + r.lines[0], a[1] + r.lines[1]], [0, 0]);
const pct = ([c, t]) => (t ? (100 * c) / t : 100);
const fmt = p => `${Math.floor(p)}%`; // never round 79.6% up to "80%"

// Changed source files of the measured service, each with its lines: [{ name, lines: [run, total] }].
// JaCoCo reports per class; nested classes (Foo.Bar) belong to Foo.java.
function changedFilesCoverage(rows, files, folder) {
  const out = [];
  for (const f of files) {
    const m = f.match(new RegExp(`^${folder}/src/main/java/(.+)/([^/]+)\\.java$`));
    if (!m) continue;
    const pkg = m[1].replace(/\//g, '.');
    const mine = rows.filter(r => r.pkg === pkg && r.cls.split('.')[0] === m[2]);
    if (mine.length) out.push({ name: `${m[2]}.java`, lines: sum(mine) });
  }
  return out.sort((a, b) => pct(a.lines) - pct(b.lines));
}

// Other services (folders with Java code) that the PR changes but this report doesn't measure.
function unmeasuredFolders(files, folder) {
  const set = new Set();
  for (const f of files) {
    const m = f.match(/^([^/]+)\/src\/main\/java\//);
    if (m && m[1] !== folder) set.add(m[1]);
  }
  return [...set].sort();
}

function buildComment(rows, { service = 'User service', folder = 'userservice', changedFiles = [], minimum = 80, runUrl = '' } = {}) {
  const total = sum(rows);
  const ok = pct(total) >= minimum;
  const out = [marker(folder)];

  if (ok) {
    out.push(`### ✅ ${service}: tests cover ${fmt(pct(total))} of the code`, '');
    out.push(`${total[0]} of ${total[1]} lines of code in \`${folder}/\` run when the tests run. The minimum is ${minimum}%, so this check passes.`);
  } else {
    out.push(`### ❌ ${service}: tests cover only ${fmt(pct(total))} of the code`, '');
    out.push(`${total[0]} of ${total[1]} lines of code in \`${folder}/\` run when the tests run. The minimum is ${minimum}%, so **the build fails**. Add tests for the files marked ⚠️ below.`);
  }

  const changed = changedFilesCoverage(rows, changedFiles, folder);
  out.push('');
  if (changed.length) {
    out.push('**Files changed in this PR**', '', '| File | Lines run by tests |', '|---|---|');
    for (const f of changed) {
      const mark = pct(f.lines) >= minimum ? '✅' : '⚠️';
      out.push(`| \`${f.name}\` | ${mark} ${f.lines[0]} of ${f.lines[1]} (${fmt(pct(f.lines))}) |`);
    }
  } else {
    out.push(`This PR doesn't change any ${service.toLowerCase()} code.`);
  }

  const other = unmeasuredFolders(changedFiles, folder);
  if (other.length) {
    out.push('', `> **Not measured:** this PR changes ${other.map(o => '`' + o + '/`').join(', ')}, which ${other.length === 1 ? "doesn't" : "don't"} have a coverage report yet. The number above says nothing about ${other.length === 1 ? 'it' : 'them'}.`);
  }

  out.push('', `<sub>Counts the unit tests only (comment \`/e2e\` to run the end-to-end tests).${runUrl ? ` To see exactly which lines are tested, open [this run](${runUrl}) and download **coverage-report-${folder}**.` : ''}</sub>`);
  return out.join('\n');
}

// Entry point for actions/github-script: writes the job summary and creates or updates one PR comment.
async function run({ github, context, core, csvPath, minimum, service, folder }) {
  const fs = require('fs');
  const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  const runUrl = `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`;
  const pr = context.payload.pull_request;
  let changedFiles = [];
  if (pr) {
    changedFiles = (await github.paginate(github.rest.pulls.listFiles, { ...context.repo, pull_number: pr.number, per_page: 100 })).map(f => f.filename);
  }
  const body = buildComment(rows, { service, folder, changedFiles, minimum, runUrl });
  await core.summary.addRaw(body).write();
  if (!pr) return;
  try {
    const comments = await github.paginate(github.rest.issues.listComments, { ...context.repo, issue_number: pr.number, per_page: 100 });
    const mine =
      comments.find(c => c.user.type === 'Bot' && c.body.startsWith(marker(folder))) ||
      (folder === 'userservice' && comments.find(c => c.user.type === 'Bot' && c.body.startsWith(LEGACY_MARKER + '\n')));
    if (mine) await github.rest.issues.updateComment({ ...context.repo, comment_id: mine.id, body });
    else await github.rest.issues.createComment({ ...context.repo, issue_number: pr.number, body });
  } catch (e) {
    // Pull requests from forks get a read-only token; the job summary still has the report.
    core.warning(`Could not comment on the PR: ${e.message}`);
  }
}

module.exports = { run, parseCsv, buildComment, changedFilesCoverage, unmeasuredFolders, marker, LEGACY_MARKER };
