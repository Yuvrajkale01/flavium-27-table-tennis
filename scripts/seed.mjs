/**
 * Non-destructive Firestore seed script for FLAVIUM '27 – Table Tennis (Boys).
 *
 * Uses Firebase Client SDK or REST? Wait: Firestore rules restrict writes strictly
 * to the admin's authenticated UID (or Firebase Admin SDK with local credentials).
 * This script reads GOOGLE_APPLICATION_CREDENTIALS (never committed to GitHub) OR
 * verifies draw counts locally when run with --dry-run.
 *
 * For zero-secret browser seeding, sign into /admin with your authorized Google
 * account and click "Initialize Missing Draws" — it runs the exact same
 * non-destructive merge logic and NEVER overwrites existing results.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const teamDoc = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/data/teamDraw.json'), 'utf8'));
const singlesDoc = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/data/singlesDraw.json'), 'utf8'));

function hasRecordedProgress(m) {
  return (
    m.status !== 'upcoming' ||
    (m.scoreA && m.scoreA.trim() !== '') ||
    (m.scoreB && m.scoreB.trim() !== '') ||
    (m.setsText && m.setsText.trim() !== '') ||
    (m.tableLabel && m.tableLabel.trim() !== '') ||
    m.winner !== null ||
    m.winnerName !== null
  );
}

function mergeSeedNonDestructively(existingDoc, freshDoc) {
  if (!existingDoc || !existingDoc.matches) {
    return { doc: freshDoc, created: true, preservedMatches: 0 };
  }
  const mergedMatches = {};
  let preservedCount = 0;
  for (const [key, freshMatch] of Object.entries(freshDoc.matches)) {
    const existingMatch = existingDoc.matches[key];
    if (existingMatch) {
      mergedMatches[key] = existingMatch;
      if (hasRecordedProgress(existingMatch)) preservedCount += 1;
    } else {
      mergedMatches[key] = freshMatch;
    }
  }
  return {
    doc: {
      ...freshDoc,
      matches: mergedMatches,
      champion: existingDoc.champion ?? null,
      updatedAt: existingDoc.updatedAt ?? freshDoc.updatedAt,
      ...(existingDoc.updatedBy ? { updatedBy: existingDoc.updatedBy } : {}),
    },
    created: false,
    preservedMatches: preservedCount,
  };
}

console.log('Draw integrity check:');
console.log(`  Team:    ${teamDoc.entries.length} teams, ${Object.keys(teamDoc.matches).length} matches`);
console.log(`  Singles: ${singlesDoc.entries.length} players, ${Object.keys(singlesDoc.matches).length} matches`);

if (process.argv.includes('--dry-run')) {
  console.log('Dry-run complete. No database writes performed.');
  process.exit(0);
}

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.log('\nNo GOOGLE_APPLICATION_CREDENTIALS set.');
  console.log('Recommended: Sign in at /admin on your deployed site (or localhost) with your authorized Google account and click "Seed Draw to Firestore".');
  console.log('Alternatively, set GOOGLE_APPLICATION_CREDENTIALS to a local untracked service account JSON outside the repo and install firebase-admin temporarily.');
  process.exit(0);
}

const { initializeApp, cert } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');

const serviceAccount = JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

for (const fresh of [teamDoc, singlesDoc]) {
  const ref = db.collection('events').doc(fresh.id);
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({ ...fresh, updatedAt: new Date().toISOString() });
    console.log(`[CREATED] events/${fresh.id} (${fresh.totalParticipants} entries, ${fresh.totalMatches} matches)`);
  } else {
    const existing = snap.data();
    const { doc, preservedMatches } = mergeSeedNonDestructively(existing, fresh);
    // Only write if missing matches were added; never touch existing results
    const missingCount = Object.keys(fresh.matches).filter((k) => !existing.matches?.[k]).length;
    if (missingCount > 0) {
      await ref.set(doc);
      console.log(`[MERGED]  events/${fresh.id}: added ${missingCount} missing matches, preserved ${preservedMatches} matches with results.`);
    } else {
      console.log(`[SKIPPED] events/${fresh.id} already exists (${preservedMatches} matches with results preserved).`);
    }
  }
}
