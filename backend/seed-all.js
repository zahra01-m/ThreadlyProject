// One command that fills an empty or half-filled database. Safe to run again (no duplicates, nothing is deleted
// except the six old text-only sample products). Run:  node seed-all.js
import { spawnSync } from 'node:child_process';

const steps = ['ensure-admin.js', 'add-products.js', 'add-more.js', 'add-packs.js', 'add-14-44.js', 'add-19-34.js', 'add-15-45.js', 'seed-posts.js'];
for (const file of steps) {
  console.log(`\n== ${file}`);
  const r = spawnSync(process.execPath, [file], { stdio: 'inherit' });
  if (r.status !== 0) { console.error(`\nStopped: ${file} failed. Read the error above.`); process.exit(1); }
}
console.log('\nAll done. Products with images should show 440.');
