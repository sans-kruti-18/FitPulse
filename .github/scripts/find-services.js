// Lists the Maven services in this repo (top-level folders with a pom.xml) for the CI matrix.
// Run by .github/workflows/ci.yml; prints "matrix=<json>" for $GITHUB_OUTPUT.

const fs = require('fs');
const path = require('path');

// "userservice" -> "User service", "activity-service" -> "Activity service".
function displayName(folder) {
  const base = folder.replace(/[-_]?service$/i, '').replace(/[-_]+/g, ' ').trim();
  return base ? `${base[0].toUpperCase()}${base.slice(1)} service` : folder;
}

// Reads the settings CI needs from a pom.xml.
function describe(folder, pom) {
  const java = (pom.match(/<java\.version>\s*([^<\s]+)\s*<\/java\.version>/) || [])[1] || '25';
  return {
    folder,
    name: displayName(folder),
    java,
    spotless: pom.includes('<artifactId>spotless-maven-plugin</artifactId>'),
    jacoco: pom.includes('<artifactId>jacoco-maven-plugin</artifactId>'),
  };
}

function findServices(root) {
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('.'))
    .map(d => d.name)
    .filter(name => fs.existsSync(path.join(root, name, 'pom.xml')))
    .sort()
    .map(name => describe(name, fs.readFileSync(path.join(root, name, 'pom.xml'), 'utf8')));
}

if (require.main === module) {
  const services = findServices(process.argv[2] || '.');
  if (!services.length) {
    console.error('No services found (no top-level folder has a pom.xml).');
    process.exit(1);
  }
  console.error(`Services: ${services.map(s => s.folder).join(', ')}`);
  console.log(`matrix=${JSON.stringify(services)}`);
}

module.exports = { findServices, describe, displayName };
