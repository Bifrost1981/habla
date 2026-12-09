// Auswertung des Nutzertests (WP-14).
//   node --experimental-strip-types --no-warnings scripts/studie-auswertung.ts [ordner] [--pruefen] [--bericht datei.md]
// Liest alle Ergebnisdateien der Testpersonen (*.json, ausgegeben in den Einstellungen unter „Nutzertest“) und
// `einwilligungen.json` (Teilnahmecode → Datum der unterschriebenen Einwilligung, ohne Namen) aus dem Ordner
// (Vorgabe: testdaten/studie, von Git ausgeschlossen) und schreibt einen Bericht in Markdown.
// --pruefen: Rückgabecode 1, solange der Test nicht vollständig ist (Abnahmebedingung von WP-14).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { SKILL_LABEL, SKILLS } from '../src/lib/assessment.ts';
import {
  parseStudyExport,
  STUDY_MIN_DAYS,
  STUDY_PARTICIPANTS,
  studyProblems,
  summarize,
  type Consents,
  type StudyExport,
} from '../src/lib/study.ts';
import type { Skill } from '../src/types.ts';

const args = process.argv.slice(2);
const check = args.includes('--pruefen');
const reportAt = args.indexOf('--bericht');
const reportFile = reportAt >= 0 ? args[reportAt + 1] : null;
const dir = args.find((a, i) => !a.startsWith('--') && (reportAt < 0 || i !== reportAt + 1)) ?? 'testdaten/studie';

const problems: string[] = [];
const exports: StudyExport[] = [];
let consents: Consents = {};

if (!existsSync(dir)) {
  problems.push(`Ordner ${dir} fehlt – noch keine Ergebnisse`);
} else {
  const consentFile = join(dir, 'einwilligungen.json');
  if (existsSync(consentFile)) {
    try {
      const c = JSON.parse(readFileSync(consentFile, 'utf8'));
      if (typeof c !== 'object' || c === null || Array.isArray(c) || !Object.values(c).every((v) => typeof v === 'string'))
        problems.push('einwilligungen.json: erwartet { "T1": "JJJJ-MM-TT", … }');
      else consents = c as Consents;
    } catch {
      problems.push('einwilligungen.json: kein gültiges JSON');
    }
  } else problems.push('einwilligungen.json fehlt');
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'einwilligungen.json').sort()) {
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    } catch {
      problems.push(`${f}: kein gültiges JSON`);
      continue;
    }
    const r = parseStudyExport(raw);
    if (r.ok) exports.push(r.data);
    else problems.push(`${f}: ${r.error}`);
  }
}
problems.push(...studyProblems(exports, consents));

/* ───── Bericht ───── */
const sign = (v: number | null) => (v === null ? '–' : `${v > 0 ? '+' : ''}${v}`);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const summaries = exports.map(summarize).sort((a, b) => a.code.localeCompare(b.code, 'de', { numeric: true }));
const lines: string[] = [];
lines.push(`# Nutzertest – Auswertung`, '');
lines.push(`Ordner: \`${basename(dir)}\` · Personen mit Datei: ${summaries.length} · erstellt ${new Date().toISOString().slice(0, 10)}`, '');
lines.push(
  `Abnahme (WP-14): mindestens ${STUDY_PARTICIPANTS} Personen mit Einwilligung, je mindestens eine Einheit mit Vor- und Nachtest, Lernzeitraum mindestens ${STUDY_MIN_DAYS} Tage.`,
  '',
);
lines.push('## Je Person', '');
lines.push(
  `| Code | Lerntage | Zeitraum (Tage) | Minuten | Lektionen | Einheiten mit Vor- und Nachtest | ${SKILLS.map((s) => `Δ ${SKILL_LABEL[s]}`).join(' | ')} |`,
);
lines.push(`| --- | --- | --- | --- | --- | --- | ${SKILLS.map(() => '---').join(' | ')} |`);
for (const s of summaries)
  lines.push(
    `| ${s.code} | ${s.learningDays} | ${s.spanDays} | ${s.minutes} | ${s.lessons} | ${s.units.map((u) => u.unit).join(', ') || '–'} | ${SKILLS.map((k) => sign(s.change[k])).join(' | ')} |`,
  );
lines.push('', 'Δ = Veränderung in Prozentpunkten (letzter Nachtest minus Vortest), Durchschnitt über die Einheiten der Person.', '');
lines.push('## Gruppe', '');
lines.push('| Fertigkeit | Personen mit Wert | Median Δ | Mittel Δ | Spanne |', '| --- | --- | --- | --- | --- |');
for (const k of SKILLS as readonly Skill[]) {
  const vals = summaries.map((s) => s.change[k]).filter((v): v is number => v !== null);
  lines.push(
    vals.length
      ? `| ${SKILL_LABEL[k]} | ${vals.length} | ${sign(median(vals))} | ${sign(Math.round(vals.reduce((a, b) => a + b, 0) / vals.length))} | ${sign(Math.min(...vals))} bis ${sign(Math.max(...vals))} |`
      : `| ${SKILL_LABEL[k]} | 0 | – | – | – |`,
  );
}
lines.push('', '## Je Person und Einheit', '');
lines.push(`| Code | Einheit | ${SKILLS.map((s) => `${SKILL_LABEL[s]} vor → nach`).join(' | ')} |`);
lines.push(`| --- | --- | ${SKILLS.map(() => '---').join(' | ')} |`);
for (const s of summaries)
  for (const u of s.units)
    lines.push(
      `| ${s.code} | ${u.unit} | ${SKILLS.map((k) => (u.pre[k] === null || u.post[k] === null ? '–' : `${u.pre[k]} → ${u.post[k]} %`)).join(' | ')} |`,
    );
lines.push('', '## Offene Punkte', '');
lines.push(...(problems.length ? problems.map((p) => `- ${p}`) : ['- keine: Der Nutzertest ist vollständig.']));
lines.push('');
const report = lines.join('\n');

if (reportFile) writeFileSync(reportFile, report);
else console.log(report);
if (check) {
  console.error(problems.length ? `Nutzertest unvollständig (${problems.length} offene Punkte).` : 'Nutzertest vollständig.');
  process.exit(problems.length ? 1 : 0);
}
