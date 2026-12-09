// Test Nutzertest-Ausgabe und Auswertung (WP-14): `node --experimental-strip-types --no-warnings scripts/test-studie.ts`
// Alle Daten hier sind ausgedacht (Testpersonen T1–T6); echte Ergebnisse liegen nur in testdaten/studie.
// 1. Teilnahmecode: nur T1–T99, Eingabe wird vereinheitlicht.
// 2. Ausgabe: genau die vorgesehenen Felder; Stimme, Wiederholungsplan und Einstellungen außer Aussprache,
//    Tagesziel und Sprechübungen sind nicht enthalten; die Datei besteht die eigene Prüfung.
// 3. Prüfung beim Einlesen: Gegenproben (zusätzliches Feld, falscher Code, falsche Antwort, fehlendes Feld …).
// 4. Zusammenfassung: Lerntage, Zeitraum, Minuten und Veränderung je Fertigkeit mit bekannten Zahlen.
// 5. Abnahmebedingung: fünf vollständige Personen bestehen; Gegenproben für jede Bedingung.
// 6. Skript: Bericht mit fünf Personen, --pruefen 0; leerer Ordner und unvollständige Daten → 1.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_PROGRESS } from '../src/lib/storage.ts';
import {
  buildStudyExport,
  normalizeCode,
  parseStudyExport,
  studyFileName,
  studyProblems,
  summarize,
  type Consents,
  type StudyExport,
} from '../src/lib/study.ts';
import type { AssessmentAnswer, AssessmentRecord, Progress, Skill } from '../src/types.ts';

/* 1. Teilnahmecode */
assert.equal(normalizeCode(' t3 '), 'T3');
assert.equal(normalizeCode('T12'), 'T12');
for (const bad of ['', 'T0', 'T03', 'T100', 'X1', '3', 'Anna', 'T 3', 'T3a']) assert.equal(normalizeCode(bad), null, `Code „${bad}“`);
assert.equal(studyFileName('T3', new Date('2027-01-20T10:00:00Z')), 'habla-nutzertest-T3-2027-01-20.json');

/* Hilfen: ausgedachter Lernstand */
const answers = (scores: Record<Skill, (0 | 1 | null)[]>): AssessmentAnswer[] =>
  (Object.keys(scores) as Skill[]).flatMap((skill) => scores[skill].map((score, i) => ({ skill, es: `Frase ${skill} ${i}.`, score })));
const rec = (unit: string, kind: 'pre' | 'post', at: string, s: Record<Skill, (0 | 1 | null)[]>): AssessmentRecord => ({
  unit,
  kind,
  at,
  answers: answers(s),
});
/** Lernzeit an `n` aufeinanderfolgenden Tagen ab `start`, je `sec` Sekunden. */
const days = (start: string, n: number, sec = 600) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [new Date(Date.parse(start) + i * 86_400_000).toISOString().slice(0, 10), sec]));

function progress(over: Partial<Progress> = {}): Progress {
  return {
    ...DEFAULT_PROGRESS,
    onboarded: true,
    settings: { ...DEFAULT_PROGRESS.settings, voiceURI: 'com.apple.voice.Monica-Geheim', rate: 'slow' },
    lessons: { 'u1-l1': { accuracy: 0.9, completedAt: '2027-01-05T09:00:00Z' }, 'u1-l2': { accuracy: 0.7, completedAt: '2027-01-06T09:00:00Z' } },
    srs: { hola: { due: '2027-01-08', interval: 2, ease: 2.5, reps: 1 } as unknown as Progress['srs'][string] },
    reviewLog: [
      { id: 'hola', day: '2027-01-06', rating: 3, days: 2 },
      { id: 'gracias', day: '2027-01-06', rating: 1, days: 1 },
    ],
    streak: { count: 4, lastDay: '2027-01-18' },
    activity: days('2027-01-05', 14),
    assessments: [
      rec('u1', 'pre', '2027-01-05T08:00:00Z', { listen: [1, 0, 0, 0], recall: [0, 0, 0, 0], speak: [1, 1, 0, 0] }),
      rec('u1', 'post', '2027-01-18T08:00:00Z', { listen: [1, 1, 1, 0], recall: [1, 1, 0, 0], speak: [1, 1, 1, 1] }),
    ],
    stories: { u1: { correct: 3, total: 4, at: '2027-01-10T09:00:00Z' } },
    roleplays: { u1: { spoken: 5, total: 6, at: '2027-01-11T09:00:00Z' } },
    ...over,
  };
}
const NOW = new Date('2027-01-19T12:00:00Z');

/* 2. Ausgabe */
const e = buildStudyExport(progress(), 'T1', NOW);
assert.deepEqual(Object.keys(e).sort(), [
  'activity',
  'assessments',
  'code',
  'dailyGoalMin',
  'dialect',
  'exportedAt',
  'format',
  'lessons',
  'reviews',
  'roleplays',
  'speechExercises',
  'stories',
  'streak',
  'version',
]);
const text = JSON.stringify(e);
for (const secret of ['Monica-Geheim', 'voiceURI', '"srs"', 'reviewLog', '"rate"', 'gracias', 'hola'])
  assert.ok(!text.includes(secret), `Ausgabe enthält „${secret}“ nicht`);
assert.deepEqual(e.reviews, { total: 2, right: 1 });
assert.deepEqual(e.lessons.map((l) => l.id), ['u1-l1', 'u1-l2']);
assert.deepEqual(e.roleplays, [{ unit: 'u1', correct: 5, total: 6, at: '2027-01-11T09:00:00Z' }]);
assert.equal(e.exportedAt, NOW.toISOString());
const roundtrip = parseStudyExport(JSON.parse(text));
assert.ok(roundtrip.ok, roundtrip.ok ? '' : roundtrip.error);
// Antworten im Test: nur Fertigkeit, Satz des Kurses und Wertung – nichts Zusätzliches, auch wenn im Lernstand mehr stünde
const extraAnswer = progress();
(extraAnswer.assessments[0].answers[0] as unknown as Record<string, unknown>).given = 'eigene Eingabe';
assert.ok(!JSON.stringify(buildStudyExport(extraAnswer, 'T1', NOW)).includes('eigene Eingabe'));

/* 3. Gegenproben beim Einlesen */
const mutate = (f: (o: Record<string, unknown>) => void) => {
  const o = JSON.parse(text) as Record<string, unknown>;
  f(o);
  return parseStudyExport(o);
};
const rejects: [string, (o: Record<string, unknown>) => void, RegExp][] = [
  ['zusätzliches Feld (Name)', (o) => (o.name = 'Anna Beispiel'), /nicht vorgesehene Felder: name/],
  ['falsches Format', (o) => (o.format = 'anders'), /Format/],
  ['falsche Version', (o) => (o.version = 2), /Version/],
  ['Code klein', (o) => (o.code = 't1'), /Teilnahmecode/],
  ['Code Name', (o) => (o.code = 'Anna'), /Teilnahmecode/],
  ['fehlendes Feld', (o) => delete o.activity, /fehlende Felder: activity/],
  ['Lernzeit negativ', (o) => ((o.activity as Record<string, number>)['2027-01-05'] = -1), /Lernzeit/],
  ['Lernzeit falscher Tag', (o) => ((o.activity as Record<string, number>)['5.1.2027'] = 10), /Lernzeit/],
  ['Antwort mit Text', (o) => (((o.assessments as Record<string, unknown>[])[0].answers as Record<string, unknown>[])[0].given = 'x'), /Antwort/],
  ['Antwort Wert 2', (o) => (((o.assessments as Record<string, unknown>[])[0].answers as Record<string, unknown>[])[0].score = 2), /Antwort/],
  ['Testart falsch', (o) => ((o.assessments as Record<string, unknown>[])[0].kind = 'zwischen'), /Test/],
  ['Lektion mit Zusatz', (o) => ((o.lessons as Record<string, unknown>[])[0].notiz = 'x'), /Lektionen/],
  ['Rollenspiel ohne Zeit', (o) => delete (o.roleplays as Record<string, unknown>[])[0].at, /Rollenspiele/],
  ['Wiederholungen als Liste', (o) => (o.reviews = []), /Wiederholungen/],
  ['Aussprache unbekannt', (o) => (o.dialect = 'es-AR'), /Aussprache/],
];
for (const [name, f, msg] of rejects) {
  const r = mutate(f);
  assert.ok(!r.ok, `Gegenprobe „${name}“ wird abgelehnt`);
  assert.match(r.error, msg, `Gegenprobe „${name}“: ${r.error}`);
}
assert.ok(!parseStudyExport(null).ok && !parseStudyExport([]).ok && !parseStudyExport('x').ok);

/* 4. Zusammenfassung mit bekannten Zahlen */
const s = summarize(e);
assert.equal(s.code, 'T1');
assert.equal(s.learningDays, 14);
assert.equal(s.spanDays, 14);
assert.equal(s.minutes, 140);
assert.equal(s.lessons, 2);
assert.deepEqual(s.units.map((u) => u.unit), ['u1']);
assert.deepEqual(s.units[0].pre, { listen: 25, recall: 0, speak: 50 });
assert.deepEqual(s.units[0].post, { listen: 75, recall: 50, speak: 100 });
assert.deepEqual(s.change, { listen: 50, recall: 50, speak: 50 });
// Nicht gemessenes Sprechen (kein Mikrofon) bleibt leer statt 0
const noMic = summarize(
  buildStudyExport(
    progress({
      assessments: [
        rec('u2', 'pre', '2027-01-05T08:00:00Z', { listen: [0, 0, 0, 0], recall: [0, 0, 1, 0], speak: [null, null, null, null] }),
        rec('u2', 'post', '2027-01-18T08:00:00Z', { listen: [1, 1, 0, 0], recall: [1, 1, 1, 1], speak: [null, null, null, null] }),
      ],
    }),
    'T2',
    NOW,
  ),
);
assert.deepEqual(noMic.change, { listen: 50, recall: 75, speak: null });
// Nur Vortest, Nachtest vor dem Vortest, Pause von Tagen ohne Lernzeit
const gaps = summarize(
  buildStudyExport(
    progress({
      activity: { '2027-01-01': 300, '2027-01-02': 0, '2027-01-10': 300 },
      assessments: [
        rec('u1', 'post', '2027-01-01T08:00:00Z', { listen: [1, 1, 1, 1], recall: [], speak: [] }),
        rec('u1', 'pre', '2027-01-02T08:00:00Z', { listen: [0, 0, 0, 0], recall: [], speak: [] }),
        rec('u3', 'pre', '2027-01-02T08:00:00Z', { listen: [0, 0, 0, 0], recall: [], speak: [] }),
      ],
    }),
    'T3',
    NOW,
  ),
);
assert.equal(gaps.learningDays, 2);
assert.equal(gaps.spanDays, 10);
assert.equal(gaps.minutes, 10);
assert.deepEqual(gaps.units, [], 'Nachtest vor dem Vortest und Einheit ohne Nachtest zählen nicht');

/* 5. Abnahmebedingung */
const person = (code: string, over: Partial<Progress> = {}): StudyExport => buildStudyExport(progress(over), code, NOW);
const five = ['T1', 'T2', 'T3', 'T4', 'T5'].map((c) => person(c));
const consents: Consents = { T1: '2027-01-04', T2: '2027-01-04', T3: '2027-01-05', T4: '2027-01-04', T5: '2027-01-03' };
assert.deepEqual(studyProblems(five, consents), [], 'fünf vollständige Personen');
const expectProblem = (name: string, ex: StudyExport[], c: Consents, msg: RegExp) => {
  const p = studyProblems(ex, c);
  assert.ok(p.some((x) => msg.test(x)), `Gegenprobe „${name}“: ${JSON.stringify(p)}`);
};
expectProblem('nur vier', five.slice(0, 4), consents, /vollständig: 4 von mindestens 5/);
expectProblem('keine Daten', [], {}, /vollständig: 0 von mindestens 5/);
const { T2: _t2, ...withoutT2 } = consents;
expectProblem('Einwilligung fehlt', five, withoutT2, /T2: keine Einwilligung/);
expectProblem('Einwilligung nach Lernbeginn', five, { ...consents, T3: '2027-01-06' }, /T3: Einwilligung erst nach dem ersten Lerntag/);
expectProblem('Einwilligung nach Ausgabe', five, { ...consents, T4: '2027-02-01' }, /T4: Einwilligung nach der Ausgabe/);
expectProblem(
  'ohne Nachtest',
  [...five.slice(0, 4), person('T5', { assessments: [rec('u1', 'pre', '2027-01-05T08:00:00Z', { listen: [1], recall: [], speak: [] })] })],
  consents,
  /T5: keine Einheit mit Vor- und Nachtest/,
);
expectProblem(
  'nur zehn Tage',
  [...five.slice(0, 4), person('T5', { activity: days('2027-01-05', 10) })],
  consents,
  /T5: Lernzeitraum 10 Tage \(mindestens 14\)/,
);
expectProblem('doppelte Datei', [...five.slice(0, 4), person('T4')], consents, /T4: mehr als eine Datei/);
assert.match(studyProblems([...five.slice(0, 4), person('T4')], consents).join('\n'), /vollständig: 4 von mindestens 5/, 'doppelt zählt einmal');
expectProblem('Einwilligung mit Namen', five, { ...consents, 'Anna Beispiel': '2027-01-04' }, /Einwilligung Anna Beispiel: ungültiger Eintrag/);
// Eine sechste Person mit Lücken blockiert nicht, wenn fünf vollständig sind – wird aber genannt
const six = studyProblems([...five, person('T6', { activity: days('2027-01-05', 3) })], { ...consents, T6: '2027-01-04' });
assert.deepEqual(six, ['T6: Lernzeitraum 3 Tage (mindestens 14)']);

/* 6. Skript */
const script = new URL('./studie-auswertung.ts', import.meta.url).pathname;
const run = (...a: string[]) => spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', script, ...a], { encoding: 'utf8' });
const dir = mkdtempSync(join(tmpdir(), 'habla-studie-'));
try {
  for (const x of five) writeFileSync(join(dir, studyFileName(x.code, NOW)), JSON.stringify(x));
  writeFileSync(join(dir, 'einwilligungen.json'), JSON.stringify(consents));
  const ok = run(dir, '--pruefen');
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /\| T1 \| 14 \| 14 \| 140 \| 2 \| u1 \| \+50 \| \+50 \| \+50 \|/);
  assert.match(ok.stdout, /\| Hören \| 5 \| \+50 \| \+50 \| \+50 bis \+50 \|/);
  assert.match(ok.stdout, /keine: Der Nutzertest ist vollständig/);
  const reportFile = join(dir, 'bericht.md');
  assert.equal(run(dir, '--bericht', reportFile).status, 0);
  // Ungültige Datei und fehlende Einwilligung → unvollständig
  writeFileSync(join(dir, 'kaputt.json'), JSON.stringify({ ...five[0], code: 'T7', name: 'Anna' }));
  writeFileSync(join(dir, 'einwilligungen.json'), JSON.stringify({ ...consents, T5: undefined }));
  const bad = run(dir, '--pruefen');
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /kaputt\.json: nicht vorgesehene Felder: name/);
  assert.match(bad.stdout, /T5: keine Einwilligung eingetragen/);
  // Ordner fehlt
  const none = run(join(dir, 'gibt-es-nicht'), '--pruefen');
  assert.equal(none.status, 1);
  assert.match(none.stdout, /fehlt – noch keine Ergebnisse/);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(
  `OK – Teilnahmecode, Ausgabe ohne Stimme/Wiederholungsplan/Namen, ${rejects.length} Gegenproben beim Einlesen, ` +
    'Zusammenfassung mit bekannten Zahlen, Abnahmebedingung mit 9 Gegenproben, Auswertungsskript (vollständig, unvollständig, ohne Ordner).',
);
