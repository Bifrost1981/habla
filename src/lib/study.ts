// Nutzertest (WP-14): Lernstand einer Testperson als Datei ausgeben und auswerten.
// Die Datei enthält nur, was die Auswertung braucht: Teilnahmecode, Vor- und Nachtests, Lernzeit je Tag,
// abgeschlossene Lektionen, Hörgeschichten, Rollenspiele und Zahl der Wiederholungen. Keine Namen, keine
// Aufnahmen, keine freien Texte, keine Geräte- oder Stimmenkennung. Die Prüfung beim Einlesen ist streng:
// Ein Feld, das hier nicht vorgesehen ist, macht die Datei ungültig (so fällt auf, wenn mehr als geplant drinsteht).
import type { AssessmentRecord, Dialect, Progress, Skill } from '../types.ts';
import { changeOf, SKILLS, skillScores } from './assessment.ts';

export const STUDY_FORMAT = 'habla-nutzertest';
export const STUDY_VERSION = 1;
/** Mindestzahl Personen, Lerndauer in Tagen (erster bis letzter Lerntag, beide mitgezählt). */
export const STUDY_PARTICIPANTS = 5;
export const STUDY_MIN_DAYS = 14;

export interface StudyLesson {
  id: string;
  accuracy: number;
  completedAt: string;
}
export interface StudyResultEntry {
  unit: string;
  correct: number;
  total: number;
  at: string;
}
export interface StudyExport {
  format: typeof STUDY_FORMAT;
  version: typeof STUDY_VERSION;
  /** Teilnahmecode, z. B. „T3“ */
  code: string;
  /** Zeitpunkt der Ausgabe (ISO) */
  exportedAt: string;
  dialect: Dialect;
  dailyGoalMin: number;
  speechExercises: boolean;
  /** Gelernte Sekunden je Tag (JJJJ-MM-TT) */
  activity: Record<string, number>;
  lessons: StudyLesson[];
  assessments: AssessmentRecord[];
  stories: StudyResultEntry[];
  roleplays: StudyResultEntry[];
  /** Wiederholungen: Anzahl und davon richtig */
  reviews: { total: number; right: number };
  streak: number;
}

const EXPORT_KEYS = [
  'format',
  'version',
  'code',
  'exportedAt',
  'dialect',
  'dailyGoalMin',
  'speechExercises',
  'activity',
  'lessons',
  'assessments',
  'stories',
  'roleplays',
  'reviews',
  'streak',
] as const;

/** Teilnahmecode aus der Eingabe: „t3“, „ T3 “ → „T3“. Erlaubt sind T1 bis T99; sonst `null`. */
export function normalizeCode(raw: string): string | null {
  const c = raw.trim().toUpperCase();
  return /^T[1-9][0-9]?$/.test(c) ? c : null;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

export function studyFileName(code: string, now: Date): string {
  return `habla-nutzertest-${code}-${day(now)}.json`;
}

/** Baut die Ausgabe aus dem Lernstand. `code` muss schon geprüft sein (normalizeCode). */
export function buildStudyExport(p: Progress, code: string, now: Date): StudyExport {
  return {
    format: STUDY_FORMAT,
    version: STUDY_VERSION,
    code,
    exportedAt: now.toISOString(),
    dialect: p.settings.dialect,
    dailyGoalMin: p.settings.dailyGoalMin,
    speechExercises: p.settings.speechExercises,
    activity: { ...p.activity },
    lessons: Object.entries(p.lessons)
      .map(([id, l]) => ({ id, accuracy: l.accuracy, completedAt: l.completedAt }))
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt)),
    assessments: p.assessments.map((a) => ({
      unit: a.unit,
      kind: a.kind,
      at: a.at,
      answers: a.answers.map((x) => ({ skill: x.skill, es: x.es, score: x.score })),
    })),
    stories: Object.entries(p.stories).map(([unit, s]) => ({ unit, correct: s.correct, total: s.total, at: s.at })),
    roleplays: Object.entries(p.roleplays).map(([unit, r]) => ({ unit, correct: r.spoken, total: r.total, at: r.at })),
    reviews: { total: p.reviewLog.length, right: p.reviewLog.filter((r) => r.rating === 3).length },
    streak: p.streak.count,
  };
}

/* ───── Einlesen und prüfen ───── */

export type ParseResult = { ok: true; data: StudyExport } | { ok: false; error: string };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isDay = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x);
const isIso = (x: unknown): x is string => isStr(x) && !Number.isNaN(Date.parse(x));
const exactKeys = (o: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(o).length === keys.length && keys.every((k) => k in o);

function checkEntries(list: unknown, what: string): string | null {
  if (!Array.isArray(list)) return `${what}: keine Liste`;
  for (const e of list) {
    if (!isObj(e) || !exactKeys(e, ['unit', 'correct', 'total', 'at'])) return `${what}: Eintrag mit falschen Feldern`;
    if (!isStr(e.unit) || !isNum(e.correct) || !isNum(e.total) || !isIso(e.at)) return `${what}: ungültiger Eintrag`;
  }
  return null;
}

/** Prüft eine eingelesene Datei streng (genau die vorgesehenen Felder, gültige Werte). */
export function parseStudyExport(raw: unknown): ParseResult {
  const bad = (error: string): ParseResult => ({ ok: false, error });
  if (!isObj(raw)) return bad('kein Objekt');
  if (raw.format !== STUDY_FORMAT) return bad('falsches Format');
  if (raw.version !== STUDY_VERSION) return bad(`unbekannte Version ${String(raw.version)}`);
  const extra = Object.keys(raw).filter((k) => !(EXPORT_KEYS as readonly string[]).includes(k));
  if (extra.length) return bad(`nicht vorgesehene Felder: ${extra.join(', ')}`);
  const missing = EXPORT_KEYS.filter((k) => !(k in raw));
  if (missing.length) return bad(`fehlende Felder: ${missing.join(', ')}`);
  if (!isStr(raw.code) || normalizeCode(raw.code) !== raw.code) return bad('ungültiger Teilnahmecode');
  if (!isIso(raw.exportedAt)) return bad('ungültiger Ausgabezeitpunkt');
  if (raw.dialect !== 'es-ES' && raw.dialect !== 'es-MX') return bad('ungültige Aussprache');
  if (!isNum(raw.dailyGoalMin) || typeof raw.speechExercises !== 'boolean' || !isNum(raw.streak))
    return bad('ungültige Einstellungen');
  if (!isObj(raw.activity) || !Object.entries(raw.activity).every(([k, v]) => isDay(k) && isNum(v) && v >= 0))
    return bad('ungültige Lernzeit');
  if (
    !Array.isArray(raw.lessons) ||
    !raw.lessons.every(
      (l) => isObj(l) && exactKeys(l, ['id', 'accuracy', 'completedAt']) && isStr(l.id) && isNum(l.accuracy) && isIso(l.completedAt),
    )
  )
    return bad('ungültige Lektionen');
  if (!Array.isArray(raw.assessments)) return bad('ungültige Tests');
  for (const a of raw.assessments) {
    if (!isObj(a) || !exactKeys(a, ['unit', 'kind', 'at', 'answers'])) return bad('Test mit falschen Feldern');
    if (!isStr(a.unit) || (a.kind !== 'pre' && a.kind !== 'post') || !isIso(a.at) || !Array.isArray(a.answers))
      return bad('ungültiger Test');
    for (const x of a.answers)
      if (
        !isObj(x) ||
        !exactKeys(x, ['skill', 'es', 'score']) ||
        !(SKILLS as readonly unknown[]).includes(x.skill) ||
        !isStr(x.es) ||
        !(x.score === 0 || x.score === 1 || x.score === null)
      )
        return bad('ungültige Antwort im Test');
  }
  const e1 = checkEntries(raw.stories, 'Hörgeschichten') ?? checkEntries(raw.roleplays, 'Rollenspiele');
  if (e1) return bad(e1);
  if (!isObj(raw.reviews) || !exactKeys(raw.reviews, ['total', 'right']) || !isNum(raw.reviews.total) || !isNum(raw.reviews.right))
    return bad('ungültige Wiederholungen');
  return { ok: true, data: raw as unknown as StudyExport };
}

/* ───── Zusammenfassung je Person ───── */

export interface UnitChange {
  unit: string;
  pre: Record<Skill, number | null>;
  post: Record<Skill, number | null>;
  /** Prozentpunkte (letzter Nachtest minus Vortest) */
  change: Record<Skill, number | null>;
}
export interface ParticipantSummary {
  code: string;
  /** Tage mit Lernzeit */
  learningDays: number;
  /** erster bis letzter Lerntag, beide mitgezählt (0 ohne Lernzeit) */
  spanDays: number;
  minutes: number;
  lessons: number;
  /** Einheiten mit Vor- und Nachtest */
  units: UnitChange[];
  /** Durchschnitt der Veränderung über diese Einheiten, je Fertigkeit */
  change: Record<Skill, number | null>;
}

const pctScores = (s: Record<Skill, number | null>) => {
  const out = {} as Record<Skill, number | null>;
  for (const k of SKILLS) out[k] = s[k] === null ? null : Math.round((s[k] as number) * 100);
  return out;
};
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function summarize(e: StudyExport): ParticipantSummary {
  const days = Object.entries(e.activity)
    .filter(([, s]) => s > 0)
    .map(([d]) => d)
    .sort();
  const units: UnitChange[] = [];
  for (const unit of [...new Set(e.assessments.map((a) => a.unit))]) {
    const mine = e.assessments.filter((a) => a.unit === unit).sort((a, b) => a.at.localeCompare(b.at));
    const pre = mine.find((a) => a.kind === 'pre');
    const posts = mine.filter((a) => a.kind === 'post' && (!pre || a.at >= pre.at));
    const post = posts[posts.length - 1];
    if (!pre || !post) continue;
    const s0 = skillScores(pre.answers);
    const s1 = skillScores(post.answers);
    units.push({ unit, pre: pctScores(s0), post: pctScores(s1), change: changeOf(s0, s1) });
  }
  const change = {} as Record<Skill, number | null>;
  for (const s of SKILLS) {
    const vals = units.map((u) => u.change[s]).filter((v): v is number => v !== null);
    change[s] = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  }
  return {
    code: e.code,
    learningDays: days.length,
    spanDays: days.length ? daysBetween(days[0], days[days.length - 1]) + 1 : 0,
    minutes: Math.round(Object.values(e.activity).reduce((a, b) => a + b, 0) / 60),
    lessons: e.lessons.length,
    units,
    change,
  };
}

/* ───── Abnahme mit echten Daten ───── */

/** Einwilligungen: Teilnahmecode → Datum der unterschriebenen Erklärung (JJJJ-MM-TT). Keine Namen. */
export type Consents = Record<string, string>;

/**
 * Prüft, ob der Nutzertest vollständig ist: mindestens fünf Personen mit Einwilligung, je mindestens
 * eine Einheit mit Vor- und Nachtest und mindestens zwei Wochen Lernzeitraum. Gibt die Mängel zurück (leer = vollständig).
 */
export function studyProblems(exports: StudyExport[], consents: Consents): string[] {
  const problems: string[] = [];
  const codes = exports.map((e) => e.code);
  for (const c of new Set(codes.filter((c, i) => codes.indexOf(c) !== i))) problems.push(`${c}: mehr als eine Datei`);
  for (const [c, d] of Object.entries(consents))
    if (normalizeCode(c) !== c || !isDay(d)) problems.push(`Einwilligung ${c}: ungültiger Eintrag`);
  const complete = new Set<string>();
  for (const e of exports) {
    const s = summarize(e);
    const own: string[] = [];
    if (!consents[e.code]) own.push(`${e.code}: keine Einwilligung eingetragen`);
    else if (consents[e.code] > e.exportedAt.slice(0, 10)) own.push(`${e.code}: Einwilligung nach der Ausgabe datiert`);
    else {
      const first = Object.keys(e.activity).sort()[0];
      if (first && consents[e.code] > first) own.push(`${e.code}: Einwilligung erst nach dem ersten Lerntag`);
    }
    if (!s.units.length) own.push(`${e.code}: keine Einheit mit Vor- und Nachtest`);
    if (s.spanDays < STUDY_MIN_DAYS) own.push(`${e.code}: Lernzeitraum ${s.spanDays} Tage (mindestens ${STUDY_MIN_DAYS})`);
    problems.push(...own);
    if (!own.length) complete.add(e.code);
  }
  if (complete.size < STUDY_PARTICIPANTS)
    problems.push(`vollständig: ${complete.size} von mindestens ${STUDY_PARTICIPANTS} Personen`);
  return problems;
}
