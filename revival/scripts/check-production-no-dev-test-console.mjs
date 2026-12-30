import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const assets = join(new URL('../dist/', import.meta.url).pathname, 'assets');
const files = readdirSync(assets).filter((name) => name.endsWith('.js'));
const output = files.map((name) => readFileSync(join(assets, name), 'utf8')).join('\n');
const forbidden = [
  'dev-full-game-test',
  'dev-live-royalty-double-trouble',
  'dev-preview-taunter-check',
  'Development-only live Taunter check fixture.',
  'dev-preview-ticket-mechanics',
  'Developer test controls · nonpersistent scratch run',
  'Type help for the validated command grammar',
  'Master Card ID is not source/owner-eligible',
  'spawn <deployed non-king piece-id> <vacant a1-h3 square>',
  'Synthetic dev use applied',
];
const found = forbidden.filter((text) => output.includes(text));
if (found.length) throw new Error(`Production bundle contains dev test console text: ${found.join(', ')}`);
process.stdout.write('Production bundle excludes the full-game dev console and command grammar.\n');
