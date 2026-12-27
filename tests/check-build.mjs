// Run after a build. Packages arrive in whatever syntax their authors chose,
// and one line an older phone cannot read stops the whole app from starting
// there. If this fails, add the package to transpilePackages in next.config.mjs.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const acorn = createRequire(import.meta.url)('next/dist/compiled/acorn');
const dir = '.next/static';
const files = readdirSync(dir, { recursive: true }).filter((file) => file.endsWith('.js'));
const problems = [];

for (const file of files) {
  const code = readFileSync(join(dir, file), 'utf8');
  try {
    acorn.parse(code, { ecmaVersion: 2019 });
  } catch (error) {
    problems.push(`${file}: ${error.message}\n  ${code.slice(Math.max(0, error.pos - 60), error.pos + 60)}`);
  }
}

if (!files.length) problems.push(`No scripts in ${dir}. Run the build first.`);
if (problems.length) {
  console.error(`Too new for older phones:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`${files.length} scripts, all readable by older phones.`);
