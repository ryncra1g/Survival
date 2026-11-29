/**
 * Pathway map: every input (questionnaire answer or dashboard control) and what it does to the plan, generated from the
 * engine and the plan builder, never by hand.
 *   npm run pathway-map          → writes docs/PATHWAY_MAP.md
 * tests/pathwaymap.test.ts regenerates it and fails if the file is out of date, if a flag appears that isn't listed in
 * docs/pathway-accepted.json, or if an Amazon link reaches a PDF or an email.
 *
 * For each input value the script builds the plan for a base household with only that value changed and lists what
 * differs: recommendations (tasks and text), required safety text, reference links (and their docs/FACTCHECK.md row),
 * supplies (catalog item, slot, level, quantity source, phase, what it replaces) and what changes in the PDF, fridge
 * checklist and email. Inputs that are in the approved design but not in the code yet are listed as planned, with the
 * closest behaviour that exists today where there is one. As each feature lands, its inputs move from planned to built
 * and the map regenerates.
 */
import fs from "node:fs";
import path from "node:path";
import { GEAR_SLOTS, GearLevel, withGearChoice, type Answers } from "@/lib/answers/schema";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import type { CatalogItem } from "@/lib/catalog/types";
import { fridgeContent } from "@/lib/pdf/FridgeChecklist";
import { firstScreen } from "@/lib/plan/nextSteps";
import { generatePlan } from "@/lib/plan/generate";
import { DEFAULT_CONSTANTS as C, type RuleConstants } from "@/lib/rules/constants";
import { documentStrings, lintDocument } from "@/lib/safety/linter";
import * as REQUIRED from "@/lib/safety/required";
import { lookupZip } from "@/lib/zip/profile";
import { ALL_OFFICIAL_LINKS, HOWTO } from "@/lib/zip/resources";
import { at } from "../tests/fixtures/households";
import { PERSONAS } from "../tests/fixtures/personas";
import { PATHWAY_BASE as BASE, VARIANTS } from "../tests/fixtures/pathwayVariants";

const NOW = new Date("2026-11-18");
const ROOT = process.cwd(); // the repo root (npm scripts and vitest both run from it)
export const MAP_FILE = path.join(ROOT, "docs", "PATHWAY_MAP.md");
export const ACCEPTED_FILE = path.join(ROOT, "docs", "pathway-accepted.json");

type Plan = Awaited<ReturnType<typeof generatePlan>>;
const plan = (a: Answers, c: RuleConstants = C) => generatePlan(a, c, SEED_CATALOG, { useLlm: false, now: NOW });

// ---------------------------------------------------------------------------------------------------------- facts
interface GearFact { slot: string; level: string; qty: number; qtyKey: string; phase: number; status: string; excludes: string[]; name: string }
interface Facts {
  tasks: Map<string, string>;
  lines: Set<string>;
  links: Map<string, string>;
  danger: Set<string>;
  required: Set<string>;
  gear: Map<string, GearFact>;
  first: string[];
  fridge: { first: string[]; amounts: string[]; storm: string[]; rules: string[] };
  stats: string[];
  violations: number;
}
// Sorted: the order of a module's exports differs between tsx and vitest, and the map must not.
const REQUIRED_NAMES = Object.keys(REQUIRED).filter((k) => typeof (REQUIRED as Record<string, unknown>)[k] === "string").sort();

function factsOf(r: Plan): Facts {
  const doc = r.document;
  const tasks = new Map<string, string>();
  const links = new Map<string, string>();
  const danger = new Set<string>();
  for (const s of doc.sections)
    for (const b of s.blocks) {
      if (b.type === "checklist") for (const i of b.items) { tasks.set(`${s.id}|${i.text}`, i.text); if (i.link) links.set(i.link.url, i.link.label); }
      if (b.type === "ifthen") for (const row of b.rows) tasks.set(`${s.id}|IF ${row.if}`, `If ${row.if.charAt(0).toLowerCase() + row.if.slice(1)}: ${row.then}`);
      if (b.type === "help") for (const l of b.links) links.set(l.url, l.label);
      if (b.type === "callout" && b.tone === "danger") danger.add(b.title);
    }
  const strings = documentStrings(doc);
  const all = strings.join("\n");
  const required = new Set(REQUIRED_NAMES.filter((k) => all.includes(String((REQUIRED as Record<string, unknown>)[k]).slice(0, 60))));
  const gear = new Map<string, GearFact>();
  for (const p of [...r.computed.budget.picks, ...r.computed.budget.deferred])
    gear.set(p.item.id, { slot: p.item.group ?? "-", level: p.item.level ?? "-", qty: p.qty, qtyKey: typeof p.item.qty === "number" ? `fixed ${p.item.qty}` : p.item.qty, phase: p.phase, status: p.status, excludes: p.item.excludes ?? [], name: p.item.name });
  const fc = fridgeContent(doc);
  return {
    tasks,
    lines: new Set(strings),
    links,
    danger,
    required,
    gear,
    first: firstScreen(doc).items.map((i) => i.title ?? i.text),
    fridge: { first: fc.first, amounts: fc.amounts.map((a) => `${a.value} ${a.label}`), storm: fc.day0, rules: fc.ifThen.map((x) => x.if) },
    stats: (doc.overview?.stats ?? []).map((s) => `${s.value} ${s.label}`),
    violations: lintDocument(doc).length,
  };
}

// ---------------------------------------------------------------------------------------------------------- FACTCHECK
const FACTCHECK = fs.readFileSync(path.join(ROOT, "docs", "FACTCHECK.md"), "utf8");
const FC_ROWS = FACTCHECK.split(/\r?\n/).filter((l) => /^\| [A-Z]+-?\d+[a-z]? \|/.test(l)).map((l) => ({ id: l.split("|")[1].trim(), line: l }));
const factcheckIds = (url: string) => FC_ROWS.filter((r) => r.line.includes(url)).map((r) => r.id);

// ---------------------------------------------------------------------------------------------------------- inputs
interface Input {
  group: string;
  label: string;
  /** The household this value is applied to (default: the base household) and its answers. */
  base?: Answers;
  baseLabel?: string;
  answers?: Answers;
  constants?: RuleConstants;
  /** Not in the code yet. */
  planned?: { pr: string; note: string };
  /** For a planned input: the closest thing that exists today, which the map runs instead. */
  closest?: string;
  /** Expected to equal the base (the value is already the default for this household). */
  isDefault?: boolean;
}
const variant = (name: string) => {
  const v = VARIANTS.find(([n]) => n === name);
  if (!v) throw new Error(`pathway map: no variant named "${name}"`);
  return { ...BASE, ...v[1] } as Answers;
};

/**
 * One ZIP per hazard (the first prefix in the table that qualifies). A hazard the base ZIP doesn't have rated high is
 * shown by a ZIP where it is high; one the base already has high (hurricane, flooding) by a ZIP where it is not.
 */
function hazardZips(): Input[] {
  const out: Input[] = [];
  const baseProf = lookupZip(BASE.zip);
  for (const key of ["wildfire", "hurricane", "flood", "tornado", "earthquake", "heat", "winter"] as const) {
    const wantHigh = baseProf[key] !== "high";
    for (let p = 1; p < 1000; p++) {
      const zip = `${String(p).padStart(3, "0")}01`;
      const prof = lookupZip(zip);
      if (!prof.approximate && (prof[key] === "high") === wantHigh && prof.state !== baseProf.state) {
        out.push({ group: "1. Where is home", label: `${key} ${wantHigh ? "rated high" : "not rated high"} (ZIP ${zip}, ${prof.state})`, answers: { ...BASE, zip } as Answers });
        break;
      }
    }
  }
  return out;
}

const dog = (over: object = {}) => ({ type: "dog" as const, count: 1, size: "medium" as const, specialDiet: false, medications: false, ...over });
const A = (patch: Partial<Answers>) => ({ ...BASE, ...patch }) as Answers;

function questionnaireInputs(): Input[] {
  const v = (group: string, name: string, label = name): Input => ({ group, label, answers: variant(name) });
  const x = (group: string, label: string, answers: Answers): Input => ({ group, label, answers });
  return [
    ...hazardZips(),
    x("2. Who lives with you", "one adult (solo)", A({ adults: 1 })),
    v("2. Who lives with you", "more adults", "four adults"),
    x("2. Who lives with you", "infant (age 0)", A({ childrenAges: [0] })),
    x("2. Who lives with you", "toddler (age 2)", A({ childrenAges: [2] })),
    v("2. Who lives with you", "a child", "child (age 8)"),
    x("2. Who lives with you", "teen (age 15)", A({ childrenAges: [15] })),
    v("2. Who lives with you", "elderly/mobility", "someone elderly or with limited mobility"),
    v("3. Little ones", "diapers", "diapers"), v("3. Little ones", "formula", "infant formula"), v("3. Little ones", "toddler milk", "toddler milk"),
    v("4. Pets", "dog", "a large dog"), v("4. Pets", "cat", "a cat"), v("4. Pets", "other pet", "another kind of pet"),
    x("4. Pets", "a medium dog", A({ pets: [dog()] })),
    v("4. Pets", "pet special diet", "pet on a special diet"), v("4. Pets", "pet medication", "pet takes medication"),
    v("5. Medical needs", "prescriptions", "daily prescriptions"), v("5. Medical needs", "CPAP", "CPAP/BiPAP"), v("5. Medical needs", "oxygen", "oxygen concentrator"), v("5. Medical needs", "nebulizer", "nebulizer"),
    x("5. Medical needs", "other powered device", A({ poweredDevices: ["other"] })),
    v("6. Your home", "townhouse", "townhouse"), v("6. Your home", "apartment", "apartment"), v("6. Your home", "1 floor", "1 floor"), v("6. Your home", "4 floors", "4 floors"),
    v("6. Your home", "basement", "has a basement"), v("6. Your home", "garage", "has a garage"), v("6. Your home", "yard", "has a yard"), v("6. Your home", "shed (not for supplies)", "has a shed"),
    v("7. Heat, cooking and water", "oil heat", "heat: oil"), v("7. Heat, cooking and water", "propane heat", "heat: propane"), v("7. Heat, cooking and water", "electric heat", "heat: electric / heat pump"), v("7. Heat, cooking and water", "wood heat", "heat: wood"),
    v("7. Heat, cooking and water", "electric stove", "stove: electric"), v("7. Heat, cooking and water", "induction stove", "stove: induction"),
    v("7. Heat, cooking and water", "well", "water: private well"),
    v("8. Power", "portable generator", "backup power: portable generator"), v("8. Power", "standby generator", "backup power: standby generator"), v("8. Power", "solar + battery", "backup power: solar + battery"),
    v("8. Power", "no vehicle", "no vehicle"), v("8. Power", "diesel", "vehicle: diesel"), v("8. Power", "EV", "vehicle: EV"), v("8. Power", "hybrid", "vehicle: hybrid"),
    v("10. If you have to leave (today's questions)", "approach: stay home", "approach: stay home when it's safe"), v("10. If you have to leave (today's questions)", "approach: another property", "approach: go to another place I own"),
    v("10. If you have to leave (today's questions)", "approach: hotel or shelter", "approach: hotel or shelter"), v("10. If you have to leave (today's questions)", "approach: not sure", "approach: not sure yet"),
    v("10. If you have to leave (today's questions)", "go to: second property", "go to: second property, ~120 mi"), v("10. If you have to leave (today's questions)", "go to: hotel", "go to: hotel, ~120 mi"),
    v("10. If you have to leave (today's questions)", "go to: public shelter", "go to: public shelter"), v("10. If you have to leave (today's questions)", "go to: not sure", "go to: not sure"),
    v("10. If you have to leave (today's questions)", "far fallback", "distance ~500 mi"),
    v("11. Skills", "knows first aid", "first aid"), v("11. Skills", "knows camping", "camping"), v("11. Skills", "handy with tools", "tools / DIY"),
  ];
}

/** Dashboard controls. Built ones run for real; planned ones run their closest equivalent today (or nothing). */
function controlInputs(): Input[] {
  const g = (label: string, closest: string, answers: Answers, extra: Partial<Input> = {}): Input => ({ group: "Stage filter: 3 days / 2 weeks / Go further", label, closest, planned: { pr: "PR 2", note: "The duration question goes away; stages become a dashboard filter." }, answers, ...extra });
  const spend = (level: "essential" | "standard" | "premium"): Input => ({
    group: "Spending level (sets every gear slot at once)",
    label: `Spending: ${level}`,
    closest: `every slot defaults to ${level} (today set by the budget band)`,
    isDefault: C.budget.defaultLevel[BASE.budget] === level,
    planned: { pr: "PR 2", note: "Replaces the budget question; no budget cap or deferral." },
    constants: { ...C, budget: { ...C.budget, defaultLevel: { ...C.budget.defaultLevel, [BASE.budget]: level } } },
  });
  return [
    g("3 days", "scenario 72 hours", variant("scenario 72h")),
    g("Go further (30 days)", "scenario 30 days", variant("scenario 30d")),
    g("Go further (90 days)", "scenario 90 days", variant("scenario 90d")),
    spend("essential"), spend("standard"), spend("premium"),
    // Water filter: an answer today, a Water-card control in PR 3.
    { group: "Water filter (4 values)", label: "household filter", answers: variant("household filter"), planned: { pr: "PR 3", note: "Moves from the questionnaire to the Water card; default None." }, closest: "the answer today (household filter, 30-day scenario)" },
    { group: "Water filter (4 values)", label: "personal filter", answers: variant("personal filter"), planned: { pr: "PR 3", note: "" }, closest: "the answer today" },
    { group: "Water filter (4 values)", label: "both", answers: variant("both filters"), planned: { pr: "PR 3", note: "" }, closest: "the answer today (30-day scenario)" },
    { group: "Water filter (4 values)", label: "none (default)", answers: BASE, isDefault: true, planned: { pr: "PR 3", note: "" }, closest: "the base household has none" },
    // Short on space.
    { group: "Short on space (switch)", label: "on: very limited space", answers: variant("storage limited"), planned: { pr: "PR 5", note: "The storage question goes away; the switch swaps to compact options and shows the 3-day kit first." }, closest: "storage: very limited space" },
    { group: "Short on space (switch)", label: "on: no suitable storage", answers: variant("no suitable storage"), planned: { pr: "PR 5", note: "" }, closest: "storage: no suitable storage" },
    // Raw-land add-on.
    { group: "Raw-land add-on", label: "opened on the dashboard", answers: variant("go to: raw land"), planned: { pr: "PR 6", note: "Offered on the dashboard on purpose; owned land or land with permission only." }, closest: "go to: raw land, ~120 mi" },
  ];
}

/** Inputs in the approved design that the code doesn't have yet and that can't be approximated by an existing answer. */
const PLANNED_ONLY: { group: string; label: string; pr: string; note: string }[] = [
  { group: "Vehicles", label: "plug-in hybrid (own value, counts toward gas and gets charging advice)", pr: "PR 4", note: "Needs a new vehicleFuels value." },
  { group: "Vehicles", label: "vehicle counts per fuel type (0–6 total) and 'No vehicle' choice", pr: "PR 4", note: "Counts map to the stored vehicleFuels list." },
  { group: "Vehicles", label: "bike (optional) → 'Getting around' card", pr: "PR 4", note: "New answer; short trips, not evacuation." },
  { group: "Places to go", label: "places (select all): friend or relative / another home I own / hotel or motel / not sure yet", pr: "PR 6", note: "Replaces approach + destination." },
  { group: "Places to go", label: "which would you try first (when more than one)", pr: "PR 6", note: "Sets the fuel and distance math." },
  { group: "Places to go", label: "distance ~10 / ~25 / ~50 / ~120 / 250+ mi", pr: "PR 6", note: "Closest today: distance ~120 and ~500 mi." },
  { group: "Places to go", label: "no vehicle: how would you get there (ride from family or friends / public transit / not sure)", pr: "PR 6", note: "Feeds the 'plan your ride now' card." },
  { group: "Places to go", label: "pets: 'check that each place accepts pets'", pr: "PR 6", note: "Added per place picked." },
  { group: "Places to go", label: "not sure yet → starter list", pr: "PR 6", note: "Closest today: go to: not sure." },
  { group: "Owned items", label: "'I have this' ticks and inventory reach the engine", pr: "PR 1", note: "Today a tick only hides the Buy button and the list line; amounts are not recalculated." },
  { group: "Leaving home chapter", label: "chapter for every household: car packing, per-person lists, kids and pets, documents and medication reminders, finding an open public shelter", pr: "PR 6", note: "Today: the 'When you must leave' section." },
  { group: "Short on space", label: "space the supplies need, from engine quantities and container sizes", pr: "PR 5", note: "" },
  { group: "Kit containers", label: "home tote and go-bag as catalog items", pr: "PR 5", note: "Never offered to someone who already owns them." },
];

// ---------------------------------------------------------------------------------------------------------- diff + render
const cut = (t: string, n = 110) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const list = (xs: string[], max = 5) => (xs.length <= max ? xs : [...xs.slice(0, max), `…and ${xs.length - max} more`]);
const NOCHANGE = "(no difference)";

interface Diff {
  tasksAdded: string[]; tasksRemoved: string[]; linesAdded: string[]; linesRemoved: string[];
  dangerAdded: string[]; dangerRemoved: string[]; reqAdded: string[]; reqRemoved: string[];
  linksAdded: { url: string; label: string }[]; linksRemoved: { url: string; label: string }[];
  gearAdded: string[]; gearRemoved: string[]; gearChanged: string[];
  statsChanged: string[]; firstChanged: string[]; fridgeChanged: string[];
  changed: boolean;
}
function diff(b: Facts, v: Facts): Diff {
  const keys = (m: Map<string, string>) => [...m.keys()];
  const added = (x: Map<string, string>, y: Map<string, string>) => keys(y).filter((k) => !x.has(k)).map((k) => y.get(k)!);
  const removed = (x: Map<string, string>, y: Map<string, string>) => keys(x).filter((k) => !y.has(k)).map((k) => x.get(k)!);
  const taskTexts = new Set([...b.tasks.values(), ...v.tasks.values()]);
  const linesAdded = [...v.lines].filter((l) => !b.lines.has(l) && !taskTexts.has(l));
  const linesRemoved = [...b.lines].filter((l) => !v.lines.has(l) && !taskTexts.has(l));
  const gearAdded: string[] = [], gearRemoved: string[] = [], gearChanged: string[] = [];
  const desc = (id: string, g: GearFact) => `\`${id}\` [${g.slot}${g.level !== "-" ? `/${g.level}` : ""}] ×${g.qty} (quantity: ${g.qtyKey.startsWith("fixed") ? g.qtyKey : `engine \`${g.qtyKey}\``}; phase ${g.phase}${g.status === "deferred" ? ", deferred" : ""})`;
  for (const [id, g] of v.gear) {
    if (!b.gear.has(id)) {
      const repl = [...b.gear].filter(([bid, bg]) => !v.gear.has(bid) && bg.slot === g.slot && g.slot !== "-").map(([bid]) => `\`${bid}\``);
      const ex = g.excludes.length ? `; excludes ${g.excludes.map((e) => `\`${e}\``).join(", ")}` : "";
      gearAdded.push(`${desc(id, g)}${repl.length ? `; replaces ${repl.join(", ")} (same slot)` : ""}${ex}`);
    } else {
      const o = b.gear.get(id)!;
      if (o.qty !== g.qty || o.phase !== g.phase || o.status !== g.status) gearChanged.push(`\`${id}\` ×${o.qty}→×${g.qty}${o.phase !== g.phase ? `, phase ${o.phase}→${g.phase}` : ""}${o.status !== g.status ? `, ${o.status}→${g.status}` : ""}`);
    }
  }
  for (const [id, g] of b.gear)
    if (!v.gear.has(id)) {
      const by = [...v.gear].filter(([, vg]) => vg.excludes.includes(id)).map(([vid]) => `excluded by \`${vid}\``);
      const same = [...v.gear].filter(([vid, vg]) => !b.gear.has(vid) && vg.slot === g.slot && g.slot !== "-").map(([vid]) => `replaced by \`${vid}\``);
      gearRemoved.push(`\`${id}\`${[...by, ...same].length ? ` (${[...by, ...same].join("; ")})` : " (no longer relevant to this household)"}`);
    }
  const setDiff = (x: string[], y: string[]) => ({ add: y.filter((k) => !x.includes(k)), rem: x.filter((k) => !y.includes(k)) });
  const fr = (label: string, x: string[], y: string[]) => { const d = setDiff(x, y); return d.add.length || d.rem.length ? [`${label}: ${[...d.add.map((s) => `+ ${cut(s, 60)}`), ...d.rem.map((s) => `− ${cut(s, 60)}`)].join("; ")}`] : []; };
  const d: Diff = {
    tasksAdded: added(b.tasks, v.tasks), tasksRemoved: removed(b.tasks, v.tasks), linesAdded, linesRemoved,
    dangerAdded: [...v.danger].filter((t) => !b.danger.has(t)), dangerRemoved: [...b.danger].filter((t) => !v.danger.has(t)),
    reqAdded: [...v.required].filter((t) => !b.required.has(t)), reqRemoved: [...b.required].filter((t) => !v.required.has(t)),
    linksAdded: [...v.links].filter(([u]) => !b.links.has(u)).map(([url, label]) => ({ url, label })),
    linksRemoved: [...b.links].filter(([u]) => !v.links.has(u)).map(([url, label]) => ({ url, label })),
    gearAdded, gearRemoved, gearChanged,
    statsChanged: [...fr("amounts", b.stats, v.stats)],
    firstChanged: [...fr("first 3", b.first, v.first)],
    fridgeChanged: [...fr("front", b.fridge.first, v.fridge.first), ...fr("key amounts", b.fridge.amounts, v.fridge.amounts), ...fr("storm list", b.fridge.storm, v.fridge.storm), ...fr("if/then", b.fridge.rules, v.fridge.rules)],
    changed: false,
  };
  d.changed = [d.tasksAdded, d.tasksRemoved, d.linesAdded, d.linesRemoved, d.dangerAdded, d.dangerRemoved, d.reqAdded, d.reqRemoved, d.linksAdded, d.linksRemoved, d.gearAdded, d.gearRemoved, d.gearChanged].some((x) => x.length > 0);
  return d;
}

const fcLabel = (url: string) => { const ids = factcheckIds(url); return ids.length ? `FACTCHECK ${ids.join(", ")}` : "**no FACTCHECK row**"; };

function renderDiff(d: Diff): string[] {
  if (!d.changed) return [`- ${NOCHANGE}`];
  const out: string[] = [];
  const rec = [...list(d.tasksAdded).map((t) => `+ ${cut(t)}`), ...list(d.tasksRemoved).map((t) => `− ${cut(t)}`)];
  if (rec.length) out.push(`- **Recommendations:** ${rec.join(" · ")}`);
  const other = [...list(d.linesAdded, 2).map((t) => `+ ${cut(t, 80)}`), ...list(d.linesRemoved, 2).map((t) => `− ${cut(t, 80)}`)];
  if (d.linesAdded.length + d.linesRemoved.length) out.push(`- **Other plan text:** +${d.linesAdded.length} / −${d.linesRemoved.length} lines${other.length ? ` (e.g. ${other.join(" · ")})` : ""}`);
  const safety = [...d.dangerAdded.map((t) => `+ safety callout "${t}"`), ...d.dangerRemoved.map((t) => `− safety callout "${t}"`), ...d.reqAdded.map((t) => `+ required text \`${t}\``), ...d.reqRemoved.map((t) => `− required text \`${t}\``)];
  if (safety.length) out.push(`- **Required safety text:** ${safety.join(" · ")}`);
  const refs = [...list(d.linksAdded.map((l) => `+ ${l.label} (${l.url}) · ${fcLabel(l.url)}`)), ...list(d.linksRemoved.map((l) => `− ${l.label}`))];
  if (refs.length) out.push(`- **References:** ${refs.join(" · ")}`);
  const sup = [...list(d.gearAdded, 6).map((g) => `+ ${g}`), ...list(d.gearRemoved, 6).map((g) => `− ${g}`), ...list(d.gearChanged, 6).map((g) => `Δ ${g}`)];
  if (sup.length) out.push(`- **Supplies to buy:** ${sup.join(" · ")}`);
  const print = [...d.firstChanged, ...d.fridgeChanged, ...d.statsChanged];
  out.push(`- **PDF / fridge checklist / email:** ${d.tasksAdded.length + d.tasksRemoved.length + d.linesAdded.length + d.linesRemoved.length + d.gearAdded.length + d.gearRemoved.length ? "the plan PDF and the email show the same plan text and supplies (default stages)" : "same sections"}${print.length ? `; ${print.join("; ")}` : "; first 3, fridge sheet unchanged"}`);
  return out;
}

// ---------------------------------------------------------------------------------------------------------- coverage
export interface Flag { kind: "item-unreached" | "no-change" | "owned-offered" | "slot-duplicate" | "link-unsourced" | "lint"; key: string; text: string }

/** Supplies a household must not be offered, given something it already has. */
const OWNS: { have: string; answers: Answers; notOffered: (id: string, i: CatalogItem) => boolean; why: string }[] = [
  { have: "a portable generator", answers: variant("portable generator"), notOffered: (_id, i) => i.group === "generator", why: "generator slot" },
  { have: "a standby generator", answers: variant("standby generator"), notOffered: (_id, i) => i.group === "generator" || ["gas-cans", "gen-cord", "propane-20", "inlet-interlock"].includes(i.id), why: "generator slot and its accessories" },
  { have: "solar + battery", answers: variant("solar + battery"), notOffered: (id, i) => i.group === "battery-house" || id === "solar-panel", why: "house battery and solar panels" },
  { have: "a household water filter", answers: variant("household filter"), notOffered: (_id, i) => i.group === "filter", why: "filter slot" },
  { have: "both filters", answers: variant("both filters"), notOffered: (_id, i) => i.group === "filter", why: "filter slot" },
  { have: "no vehicle", answers: variant("no vehicle"), notOffered: (_id, i) => i.group === "vehicle-kit", why: "vehicle kit" },
];

/** Multi-answer households (items that need several conditions at once, e.g. a big water store needs space for drums). */
const COMBOS: { label: string; a: Answers }[] = [
  { label: "6 adults, garage storage (more than 60 gallons of water to store)", a: A({ adults: 6, hasGarage: true, storage: ["garage"] }) },
  { label: "family of 5 with garage and basement storage, 30-day scenario", a: A({ adults: 2, childrenAges: [4, 8, 11], hasGarage: true, hasBasement: true, storage: ["garage", "basement"], scenarioDays: 30 }) },
];

interface GapSpec { id: string; title: string; answers: Answers; items: string[]; tasks: RegExp; gap: string; proposal: string }
const GAPS: GapSpec[] = [
  { id: "G1", title: "No vehicle, with pets", answers: A({ vehicleFuels: [], pets: [dog()] }), items: ["pet-kit", "go-bag", "go-bag-basic", "vehicle-kit"], tasks: /pet|ride|vehicle|transit/i, gap: "The plan has the ride step (\"Confirm your ride to your friends/family and a backup ride; save your county's evacuation-assistance number\"), a pet go-kit (bowls, leash, crate or carrier) and a carrier practice task. It says nothing about taking a pet on a ride or on transit, where animals are often restricted, and nothing asks the household to check that the place they will go accepts pets.", proposal: "A short \"Pets on the move\" step for households with pets and no vehicle: ask whoever is giving the ride, or the transit service, about animal rules before you need them; keep the carrier by the door; ask each place you might go whether it takes pets and name a backup for the animals. (The per-place pet check is already approved for PR 6; the ride and transit line is new.) To source: Ready.gov pets page and county emergency management pages." },
  { id: "G2", title: "Apartment, with a powered medical device", answers: A({ homeType: "apartment", floors: 1, poweredDevices: ["oxygen"], hasPrescriptions: true }), items: ["med-battery", "power-station", "power-station-small", "power-station-large", "power-bank", "generator-small"], tasks: /device|battery|oxygen|registry|power/i, gap: "An apartment household with an oxygen concentrator is offered the device-maker battery, a small power station (300–700 Wh, described for phones, lights, router and a fan \"for a day or two\") and power banks, and no generator (apartments don't get one). The plan covers registering with the utility, timing the battery, and going to a hospital or shelter if the battery drops below half. It says nothing about staying in or leaving a multi-floor building if elevators stop, or about telling building management.", proposal: "Advice: tell building management and your utility that you rely on powered medical equipment, ask how the building helps residents if elevators stop, and know the nearest place with power. To source: Ready.gov (older adults and people with disabilities; power outages) and the device maker. The plan should not state battery run times it can't source." },
  { id: "G3", title: "Short on space, large household", answers: A({ adults: 4, childrenAges: [3, 7, 10], storage: ["limited"] }), items: ["water-jug", "water-gallons", "water-bricks", "water-drum", "storage-kit", "food-freeze-dried", "coolers"], tasks: /space|compact|store/i, gap: "For 4 adults and 3 children with \"very limited space\" the plan offers 13 seven-gallon jugs (88 gallons for 14 days) and a cooler. Its own text says to use \"under-bed bins, stackable water bricks and the back of closets\", but stackable bricks are a Premium item and aren't offered at the default level, and compact freeze-dried food is Premium-only too. Nothing says how much room the supplies need.", proposal: "PR 5: the Short on space switch swaps to compact options (stackable bricks, compact food) at any Spending level and shows the 3-day kit first, with a plain \"space needed\" line computed from engine quantities and container sizes. Container sizes (jug, brick, drum, bucket) must come from catalog specs or manufacturer data." },
  { id: "G4", title: "Plug-in hybrid (EV rules) with well water", answers: A({ waterSource: "well", hasYard: true, vehicleFuels: ["ev", "gas"] }), items: ["well-switch", "generator-small", "generator-dual", "power-station-house", "power-station-house-large"], tasks: /well|pump|charg|EV/i, gap: "A plug-in hybrid entered as \"EV\" plus \"gas\" counts as two vehicles and prints separate \"Gas vehicles:\" and \"EVs:\" lines. With well water the plan does offer the well transfer switch, a small generator (the home has a yard) and a power station.", proposal: "Already approved for PR 4: plug-in hybrid as its own vehicle type that counts toward gas fuel advice and gets the charging advice once (\"Charging may be out during an outage\"). No new items." },
  { id: "G5", title: "No vehicle, limited mobility, in an apartment", answers: A({ vehicleFuels: [], elderlyOrMobility: true, homeType: "apartment", floors: 1 }), items: ["mobility-kit", "go-bag", "go-bag-basic", "power-station-small"], tasks: /ride|evacuat|assist|transport|registry|help/i, gap: "The plan has the mobility kit, two basic go-bags, the registry step (\"arrange who will help them evacuate\"), the ride step and the county evacuation-assistance number. It says nothing about getting out of a multi-floor building if elevators stop, or about accessible transportation such as paratransit.", proposal: "For the no-vehicle \"plan your ride now\" card (PR 6), when someone has mobility needs: ask the county whether accessible evacuation transportation exists and register before an emergency; agree who helps you down the stairs if elevators stop. To source: Ready.gov (older adults, people with disabilities) and county emergency management pages." },
  { id: "G6", title: "Short on space, with an infant on formula", answers: A({ childrenAges: [0], toddlerNeeds: ["formula"], storage: ["limited"] }), items: ["water-jug", "water-bricks", "storage-kit", "coolers", "pet-kit"], tasks: /formula|infant|baby|diaper|space/i, gap: "With an infant on formula and \"very limited space\" the plan offers 6 jugs and a cooler. Its own text suggests \"stackable water bricks\", which aren't offered at the default level, and says nothing about where the formula, diapers and extra water will fit.", proposal: "Same switch as G3, plus a line on the Short on space card that lists formula and diapers with the room they take (quantities from the engine). No storage times unless sourced from the formula label or CDC guidance." },
];

// ---------------------------------------------------------------------------------------------------------- build
export async function buildPathwayMap(): Promise<{ markdown: string; flags: Flag[]; gapIds: string[] }> {
  const base = await plan(BASE);
  const baseFacts = factsOf(base);
  const inputs = [...questionnaireInputs(), ...controlInputs()];

  // per-slot gear choices: each level on a household where the slot is offered
  const households: { label: string; a: Answers }[] = [{ label: "the base household", a: BASE }, ...PERSONAS.map((p) => ({ label: p.name, a: p.a as Answers }))];
  const slotRuns: { slot: string; level: string; label: string; against: Answers; answers: Answers; isDefault: boolean }[] = [];
  for (const slot of GEAR_SLOTS) {
    let home: { label: string; a: Answers } | undefined, homePlan: Plan | undefined;
    for (const h of households) { const r = await plan(h.a); if ([...r.computed.budget.picks, ...r.computed.budget.deferred].some((p) => p.item.group === slot)) { home = h; homePlan = r; break; } }
    if (!home || !homePlan) continue;
    const current = new Set([...homePlan.computed.budget.picks].filter((p) => p.item.group === slot).map((p) => p.item.level));
    const existing = new Set(SEED_CATALOG.filter((i) => i.group === slot).map((i) => i.level));
    for (const level of [...GearLevel.options.filter((l) => existing.has(l)), ...(slot === "food" ? (["mix"] as const) : [])]) slotRuns.push({ slot, level, label: home.label, against: home.a, answers: withGearChoice(home.a, slot, level as never), isDefault: current.has(level as never) || (slot === "food" && level === "mix" && !home.a.gearChoices?.food) });
  }

  // run every input
  interface Row { input: Input; d: Diff; facts: Facts; note?: string }
  const rows: Row[] = [];
  const allFacts: { label: string; facts: Facts }[] = [{ label: "base household", facts: baseFacts }];
  for (const input of inputs) {
    const a = input.answers ?? input.base ?? BASE;
    const r = await plan(a, input.constants ?? C);
    const f = factsOf(r);
    rows.push({ input, d: diff(baseFacts, f), facts: f });
    allFacts.push({ label: `${input.group}: ${input.label}`, facts: f });
  }
  const slotRows: { run: (typeof slotRuns)[number]; d: Diff; facts: Facts }[] = [];
  const againstCache = new Map<string, Facts>();
  for (const run of slotRuns) {
    const key = JSON.stringify(run.against);
    if (!againstCache.has(key)) againstCache.set(key, factsOf(await plan(run.against)));
    const f = factsOf(await plan(run.answers));
    slotRows.push({ run, d: diff(againstCache.get(key)!, f), facts: f });
    allFacts.push({ label: `gear choice ${run.slot} = ${run.level}`, facts: f });
  }
  for (const p of PERSONAS) allFacts.push({ label: `persona ${p.name}`, facts: factsOf(await plan(p.a as Answers)) });
  // A few multi-answer households, for items that need two or three conditions at once.
  for (const c of COMBOS) allFacts.push({ label: `combination: ${c.label}`, facts: factsOf(await plan(c.a)) });

  // ---------------- flags
  const flags: Flag[] = [];
  for (const r of rows) if (!r.d.changed && !r.input.isDefault) flags.push({ kind: "no-change", key: `no-change:${r.input.group}:${r.input.label}`, text: `${r.input.group} → ${r.input.label}: changes nothing in the plan` });
  for (const s of slotRows) if (!s.d.changed && !s.run.isDefault) flags.push({ kind: "no-change", key: `no-change:gear choice:${s.run.slot}=${s.run.level}`, text: `Gear choice ${s.run.slot} = ${s.run.level} (on ${s.run.label}): changes nothing` });
  // items
  const reached = new Map<string, string[]>();
  const reach = (label: string, f: Facts) => { for (const id of f.gear.keys()) { const l = reached.get(id) ?? []; if (l.length < 4 && !l.includes(label)) l.push(label); reached.set(id, l); } };
  for (const x of allFacts) reach(x.label, x.facts);
  for (const i of SEED_CATALOG) if (!reached.has(i.id)) flags.push({ kind: "item-unreached", key: `item-unreached:${i.id}`, text: `Catalog item \`${i.id}\` is not offered by any input, persona or control` });
  // ownership
  const ownRows: string[] = [];
  for (const o of OWNS) {
    const f = factsOf(await plan(o.answers));
    const bad = [...f.gear.keys()].filter((id) => o.notOffered(id, SEED_CATALOG.find((i) => i.id === id)!));
    ownRows.push(`| has ${o.have} | ${o.why} | ${bad.length ? bad.map((b) => `\`${b}\``).join(", ") : "none offered"} |`);
    for (const id of bad) flags.push({ kind: "owned-offered", key: `owned-offered:${o.have}:${id}`, text: `\`${id}\` is offered to a household that has ${o.have}` });
  }
  const dups: string[] = [];
  for (const x of allFacts) {
    const seen = new Map<string, string>();
    for (const [id, g] of x.facts.gear) if (g.slot !== "-" && g.status === "included") { if (seen.has(g.slot)) dups.push(`${x.label}: ${seen.get(g.slot)}, ${id}`); else seen.set(g.slot, id); }
  }
  for (const d of dups) flags.push({ kind: "slot-duplicate", key: `slot-duplicate:${d}`, text: `Two items in one slot at once (${d})` });
  for (const x of allFacts) if (x.facts.violations) flags.push({ kind: "lint", key: `lint:${x.label}`, text: `The safety linter flags the plan for ${x.label}` });
  // links
  const allLinks = new Map<string, string>();
  for (const x of allFacts) for (const [u, l] of x.facts.links) allLinks.set(u, l);
  for (const l of [...ALL_OFFICIAL_LINKS, ...Object.values(HOWTO)]) allLinks.set(l.url, allLinks.get(l.url) ?? l.label);
  const unsourced = [...allLinks].filter(([u]) => !factcheckIds(u).length).sort(([a], [b]) => a.localeCompare(b));
  for (const [u, l] of unsourced) flags.push({ kind: "link-unsourced", key: `link-unsourced:${u}`, text: `${l} (${u}) has no docs/FACTCHECK.md row` });

  // ---------------- gaps (evidence is generated; the statements are the proposal text and are marked for fact-check)
  const gapRows: string[] = [];
  for (const g of GAPS) {
    const r = await plan(g.answers);
    const f = factsOf(r);
    const items = g.items.filter((id) => f.gear.has(id)).map((id) => `\`${id}\` ×${f.gear.get(id)!.qty}`);
    const missing = g.items.filter((id) => !f.gear.has(id)).map((id) => `\`${id}\``);
    const tasks = [...f.tasks.values()].filter((t) => g.tasks.test(t)).map((t) => cut(t, 140));
    gapRows.push(`#### ${g.id}. ${g.title}`, "", `- **Household:** ${describe(g.answers)}`, `- **What the plan offers today:** ${items.length ? items.join(", ") : "none of the related items"}${missing.length ? `; not offered: ${missing.join(", ")}` : ""}`, `- **Related tasks today:** ${tasks.length ? list(tasks, 4).map((t) => `"${t}"`).join(" · ") : "none"}`, `- **Gap:** ${g.gap}`, `- **Proposal (needs owner fact-check; not added to the plan):** ${g.proposal}`, "");
  }

  // ---------------- markdown
  const md: string[] = [];
  const planned = rows.filter((r) => r.input.planned);
  md.push(
    "# Pathway map", "",
    "> Generated by `npm run pathway-map` from the rules engine and the plan builder. **Do not edit by hand**: `tests/pathwaymap.test.ts` regenerates it and fails when this file is out of date.", "",
    "Every input, what it adds or removes, the safety text it triggers, the references behind it, the supplies it leads to, and what it changes in the PDF, the fridge checklist and the email. Each value is the **base household with only that value changed**.", "",
    "- **Base household:** ZIP 11746 (Long Island), house, 2 adults, no kids or pets, gas heat and stove, municipal water, no backup power, one gas vehicle, closet storage, 2-week scenario, $500–1,500, plan to go to friends or family ~120 mi away.",
    "- **Status:** *built* = the input exists in the code today. *planned* = in the approved design (PR number given); the map runs the **closest behaviour that exists today** and says so. *planned only* = no equivalent exists yet.",
    "- **Supplies** list the catalog item, its slot and level, the quantity (a fixed number, or the engine quantity it comes from), the phase (the stage model arrives with PR 2), and what it replaces or excludes.", "",
  );
  // summary
  const byKind = (k: Flag["kind"]) => flags.filter((f) => f.kind === k).length;
  md.push(
    "## Summary", "",
    "| | |", "|---|---|",
    `| Inputs mapped (questionnaire answers and controls, built or closest-today) | ${rows.length} |`,
    `| Per-slot gear choices mapped | ${slotRows.length} |`,
    `| Planned inputs with no equivalent in the code yet | ${PLANNED_ONLY.length} |`,
    `| Catalog items | ${SEED_CATALOG.length} (reached: ${SEED_CATALOG.filter((i) => reached.has(i.id)).length}) |`,
    `| Reference links seen | ${allLinks.size} (without a FACTCHECK row: ${unsourced.length}) |`,
    `| **Flags** | **${flags.length}** |`,
    `| – input values that change nothing | ${byKind("no-change")} |`,
    `| – catalog items no input reaches | ${byKind("item-unreached")} |`,
    `| – supplies offered to someone who has them | ${byKind("owned-offered")} |`,
    `| – two items in one slot | ${byKind("slot-duplicate")} |`,
    `| – links without a FACTCHECK row | ${byKind("link-unsourced")} |`,
    `| – safety-linter violations | ${byKind("lint")} |`,
    `| Gaps (realistic households the catalog serves poorly) | ${GAPS.length} |`, "",
  );
  const groups = [...new Set(rows.filter((r) => !r.input.planned).map((r) => r.input.group))];
  md.push("## Part 1: questionnaire answers", "");
  for (const g of groups) {
    md.push(`### ${g}`, "");
    for (const r of rows.filter((x) => !x.input.planned && x.input.group === g)) md.push(`#### ${r.input.label}`, "", ...renderDiff(r.d), "");
  }
  md.push("## Part 2: dashboard controls", "");
  md.push("### Per-slot gear choices (built today)", "", "Each level on the first household in which the slot is offered; compared with that household's own plan.", "");
  for (const slot of GEAR_SLOTS) {
    const rs = slotRows.filter((s) => s.run.slot === slot);
    if (!rs.length) { md.push(`#### ${slot}`, "", "- not offered to the base household or any persona", ""); continue; }
    md.push(`#### ${slot} (on ${rs[0].run.label})`, "");
    for (const s of rs) md.push(`- **${s.run.level}**${s.run.isDefault ? " (already this household's level)" : ""}: ${s.d.changed ? [...s.d.gearAdded.map((x) => `+ ${x}`), ...s.d.gearRemoved.map((x) => `− ${x}`), ...s.d.gearChanged.map((x) => `Δ ${x}`)].join(" · ") || "plan text changes only" : NOCHANGE}`);
    md.push("");
  }
  const cgroups = [...new Set(planned.map((r) => r.input.group))];
  for (const g of cgroups) {
    md.push(`### ${g}`, "");
    for (const r of planned.filter((x) => x.input.group === g)) md.push(`#### ${r.input.label}`, "", `*Planned in ${r.input.planned!.pr}. Closest today: ${r.input.closest}.*${r.input.planned!.note ? ` ${r.input.planned!.note}` : ""}`, "", ...renderDiff(r.d), "");
  }
  md.push("## Part 3: planned inputs with no equivalent in the code yet", "", "| Input | Group | Lands in | Note |", "|---|---|---|---|", ...PLANNED_ONLY.map((p) => `| ${p.label} | ${p.group} | ${p.pr} | ${p.note || "—"} |`), "");
  md.push("## Coverage", "");
  md.push("### Catalog items and the inputs that reach them", "", "| Item | Slot / level | Phase | Quantity from | Reached by (up to 4) |", "|---|---|---|---|---|");
  for (const i of SEED_CATALOG) md.push(`| \`${i.id}\` | ${i.group ?? "–"}${i.level ? `/${i.level}` : ""} | ${i.phase} | ${typeof i.qty === "number" ? `fixed ${i.qty}` : `\`${i.qty}\``} | ${reached.has(i.id) ? reached.get(i.id)!.map((x) => cut(x, 48)).join("; ") : "**NOT REACHED**"} |`);
  md.push("", "### Input values that change nothing", "");
  const nc = flags.filter((f) => f.kind === "no-change");
  md.push(...(nc.length ? nc.map((f) => `- **FLAG** ${f.text}`) : ["None."]), "");
  md.push("### Supplies offered to someone who already has them", "", "| Household has | Must not be offered | Offered anyway |", "|---|---|---|", ...ownRows, "");
  md.push(...(dups.length ? dups.map((d) => `- **FLAG** two items in one slot: ${d}`) : ["No household is offered two items from the same slot at once.", ""]));
  md.push("*Not yet checked (planned in PR 1): supplies marked as owned from the dashboard. Today the plan hides the Buy button but still counts the item.*", "");
  md.push("### Reference links without a FACTCHECK.md row", "", `${unsourced.length} of ${allLinks.size} links have no row naming them as a source in docs/FACTCHECK.md. They are official pages (Ready.gov, FEMA, CDC, EPA, state and county emergency management); the rows in FACTCHECK.md were added for new sentences, not for every link.`, "");
  const dom = new Map<string, string[]>();
  for (const [u] of unsourced) { const h = new URL(u).hostname.replace(/^www\./, ""); dom.set(h, [...(dom.get(h) ?? []), u]); }
  md.push("| Site | Links without a row |", "|---|---|", ...[...dom].sort(([a], [b]) => a.localeCompare(b)).map(([h, us]) => `| ${h} | ${us.length} |`), "", "<details><summary>Every link without a row</summary>", "", ...unsourced.map(([u, l]) => `- ${l}: ${u}`), "", "</details>", "");
  md.push("### Gaps: realistic households the catalog doesn't serve well", "", GAPS.length ? "Each gap shows what the plan offers today (generated) and a proposal. **Proposals are not in the plan.** Each needs an owner fact-check and approval before it's added." : "None recorded.", "", ...gapRows);
  return { markdown: md.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n", flags, gapIds: GAPS.map((g) => g.id) };
}

function describe(a: Answers): string {
  const bits = [`${a.adults} adult${a.adults === 1 ? "" : "s"}`, a.childrenAges.length ? `${a.childrenAges.length} child${a.childrenAges.length === 1 ? "" : "ren"}` : "", a.pets.length ? `pets (${a.pets.map((p) => `${p.count} ${p.type}`).join(", ")})` : "", a.elderlyOrMobility ? "limited mobility" : "", a.poweredDevices.length ? `powered device (${a.poweredDevices.join(", ")})` : "", a.homeType, a.vehicleFuels.length ? `vehicles: ${a.vehicleFuels.join(", ")}` : "no vehicle", a.waterSource === "well" ? "well water" : "", `storage: ${a.storage.join(", ")}`];
  return bits.filter(Boolean).join(", ");
}

// ---------------------------------------------------------------------------------------------------------- accepted flags
/**
 * docs/pathway-accepted.json: the owner's decision on each flag and each gap. A flag that isn't listed fails the test, so a
 * new flag can't appear unnoticed. `status`: "open" (found by the map, not yet reviewed), "accepted" (the owner accepts it
 * as it is) or, for a gap, "proposed" (a proposal waiting for the owner's OK). Existing statuses are never overwritten.
 */
export interface Accepted { key: string; status: "open" | "accepted" | "proposed" | "approved" | "declined"; note?: string }
export const loadAccepted = (): Accepted[] => (fs.existsSync(ACCEPTED_FILE) ? (JSON.parse(fs.readFileSync(ACCEPTED_FILE, "utf8")) as { entries: Accepted[] }).entries : []);
function syncAccepted(flags: Flag[], gapIds: string[]) {
  const have = new Map(loadAccepted().map((e) => [e.key, e]));
  const wanted = [...flags.map((f) => f.key), ...gapIds.map((g) => `gap:${g}`)];
  const entries = wanted.map((k) => have.get(k) ?? { key: k, status: (k.startsWith("gap:") ? "proposed" : "open") as Accepted["status"] });
  fs.writeFileSync(ACCEPTED_FILE, JSON.stringify({ entries }, null, 2) + "\n");
  return entries;
}

// ---------------------------------------------------------------------------------------------------------- CLI
if (process.argv[1]?.endsWith("pathway-map.ts")) {
  buildPathwayMap().then(({ markdown, flags, gapIds }) => {
    fs.writeFileSync(MAP_FILE, markdown);
    if (process.argv.includes("--sync-accepted")) syncAccepted(flags, gapIds);
    const write = process.argv.includes("--list-flags");
    console.log(`wrote ${path.relative(ROOT, MAP_FILE)} (${markdown.split("\n").length} lines, ${flags.length} flags)`);
    const counts: Record<string, number> = {};
    for (const f of flags) counts[f.kind] = (counts[f.kind] ?? 0) + 1;
    console.log(counts);
    if (write) for (const f of flags) console.log(`${f.kind}\t${f.key}`);
  });
}
void at;
