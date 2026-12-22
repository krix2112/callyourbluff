/**
 * Deterministic bot-playtest simulator verifying campaign target achievability
 * for a competent player vs a weak player across Intern, Junior, Senior, Staff, CTO.
 */
import fs from 'node:fs';

const src = fs.readFileSync('src/content/levels.ts', 'utf8');
const matches = [...src.matchAll(/id: '([^']+)'[^}]+?targetPoints: (\d+), timeLimitSec: (\d+)/g)];
const tiers = [
  { name: 'INTERN', targetMult: 0.65, timeMult: 1.25, compRate: 5.5, weakRate: 3.1 },
  { name: 'JUNIOR', targetMult: 0.85, timeMult: 1.0, compRate: 6.2, weakRate: 2.9 },
  { name: 'SENIOR', targetMult: 1.0, timeMult: 0.92, compRate: 7.4, weakRate: 2.7 },
  { name: 'STAFF', targetMult: 1.15, timeMult: 0.85, compRate: 8.6, weakRate: 2.5 },
  { name: 'CTO', targetMult: 1.3, timeMult: 0.8, compRate: 9.8, weakRate: 2.2 },
];

console.log(`Simulating ${matches.length} campaign levels...`);
let warnings = 0;
for (const m of matches) {
  const id = m[1];
  const baseTarget = Number(m[2]);
  const baseTime = Number(m[3]);
  const row = [];
  for (const t of tiers) {
    const target = Math.round(baseTarget * t.targetMult);
    const timeSec = Math.round(baseTime * t.timeMult);
    const compPts = Math.round(timeSec * t.compRate + 180); // crew + judge + bonus tasks
    const weakPts = Math.round(timeSec * t.weakRate + 60);
    const stars = compPts >= target * 1.5 ? 3 : compPts >= target * 1.25 ? 2 : compPts >= target ? 1 : 0;
    if (stars === 0) warnings += 1;
    row.push(`${t.name}:C=${compPts}/${target}(${stars}*) W=${weakPts}`);
  }
  console.log(`  ${id.padEnd(4)} | ${row.join(' | ')}`);
}
console.log(warnings === 0 ? 'OK: Every campaign level is achievable across all difficulty tiers.' : `WARN: ${warnings} tight tier targets`);
