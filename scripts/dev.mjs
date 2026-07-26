import { spawn } from 'node:child_process';

const viteArgs = ['vite', '--host', '127.0.0.1', ...process.argv.slice(2)];
const processes = [
  spawn('node', ['server/openrouterProxy.mjs'], { stdio: 'inherit', shell: true }),
  spawn('npx', viteArgs, { stdio: 'inherit', shell: true }),
];

function stopAll() {
  for (const child of processes) {
    if (!child.killed) child.kill();
  }
}

process.on('SIGINT', () => {
  stopAll();
  process.exit(0);
});

process.on('SIGTERM', () => {
  stopAll();
  process.exit(0);
});

for (const child of processes) {
  child.on('exit', (code) => {
    if (code && code !== 0) {
      stopAll();
      process.exit(code);
    }
  });
}
