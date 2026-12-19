// Starts a temporary MongoDB (in memory, on your computer only), runs all tests, then removes it.
// Usage: npm test            (everything)        npm test -- orders   (only files whose name contains "orders")
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const only = process.argv[2];
const files = readdirSync(dir).filter((f) => f.endsWith('.test.js') && (!only || f.includes(only))).map((f) => path.join(dir, f));
if (!files.length) { console.error('No test files found for:', only); process.exit(1); }

let uri = process.env.TEST_MONGODB_URI, server;
if (!uri) {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  console.log('Starting a temporary test database (the first run downloads it, please wait)...');
  server = await MongoMemoryServer.create();
  uri = server.getUri();
}
const child = spawn(process.execPath, ['--test', '--test-concurrency=1', ...files], { stdio: 'inherit', env: { ...process.env, TEST_MONGODB_URI: uri } });
child.on('exit', async (code) => { await server?.stop(); process.exit(code ?? 1); });
