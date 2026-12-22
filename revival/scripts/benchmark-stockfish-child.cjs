const path = require('node:path');
const packageDir = process.argv[2];
const enginePath = process.argv[3];
if (!packageDir || !enginePath) process.exit(2);
const createEngine = require(path.join(packageDir, 'index.js'));
const engine = createEngine(enginePath, (line) => process.stdout.write(`${line}\n`));
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  input += chunk;
  for (;;) {
    const newline = input.indexOf('\n');
    if (newline < 0) break;
    const command = input.slice(0, newline).replace(/\r$/, '');
    input = input.slice(newline + 1);
    if (!command) continue;
    try { engine.processCommand(command); }
    catch (error) { process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`); process.exitCode = 1; }
    if (command === 'quit') process.stdin.pause();
  }
});
