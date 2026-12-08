import React from "react";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import type { Block, PlanDocument } from "@/lib/plan/document";
import { CO_RULE } from "@/lib/safety/required";
import { pdfSafe } from "./PlanPdf";
import { BRAND } from "@/lib/brand";
import { labels } from "@/lib/brandLabels";
import { firstScreen } from "@/lib/plan/nextSteps";
import { GO_FURTHER_LINE, shortPlan, type StageKey } from "@/lib/plan/short";
import { listTotals, totalsLine, usdRange } from "@/lib/plan/format";

/**
 * "Put it on the fridge" sheet (off-site design pass): two sides, readable from arm's length, black-and-white safe.
 *   Front: the first 3 steps, the key amounts and the emergency contacts with blanks to fill in.
 *   Back:  the If… then… rules, "When a storm or outage is coming", and the carbon monoxide rule.
 * Large type, real checkboxes, black ink on white; nothing relies on color. It is always exactly two pages: the sheet
 * is rendered at the largest type, and if a household's long text spills onto a third page it is rendered again one
 * step smaller (and with fewer rules) until it fits (renderFridgeChecklist). tests/offsite.test.ts checks every persona
 * and a stress household with very long text.
 */
const ink = "#111111";
const muted = "#444444";

/** Type scale and how many if/then rules and storm steps to print, largest first. */
export const FRIDGE_LEVELS = [
  { f: 1, rules: 7, storm: 7 },
  { f: 0.92, rules: 6, storm: 6 },
  { f: 0.84, rules: 5, storm: 5 },
  { f: 0.76, rules: 4, storm: 4 },
  { f: 0.68, rules: 3, storm: 3 },
] as const;
type Level = (typeof FRIDGE_LEVELS)[number];

const styles = (f: number) =>
  StyleSheet.create({
    page: { paddingVertical: 32, paddingHorizontal: 40, fontSize: 12 * f, fontFamily: "Helvetica", color: ink, lineHeight: 1.3 },
    top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 2, borderBottomColor: ink, paddingBottom: 6, marginBottom: 6 },
    title: { fontSize: 28 * f, fontFamily: "Helvetica-Bold", lineHeight: 1.1 },
    sub: { fontSize: 10.5 * f, color: muted, maxWidth: 230, textAlign: "right" },
    duplex: { fontSize: 9, color: muted, marginBottom: 8 },
    h: { fontSize: 16 * f, fontFamily: "Helvetica-Bold", marginTop: 11 * f, marginBottom: 5 },
    row: { flexDirection: "row", marginVertical: 3 * f, alignItems: "flex-start" },
    bigBox: { width: 18 * f, height: 18 * f, flexShrink: 0, borderWidth: 2, borderColor: ink, marginRight: 12, marginTop: 1 },
    box: { width: 13 * f, height: 13 * f, flexShrink: 0, borderWidth: 1.6, borderColor: ink, marginRight: 9, marginTop: 2 },
    first: { fontSize: 16 * f, fontFamily: "Helvetica-Bold", flex: 1 },
    amounts: { flexDirection: "row", gap: 8, marginTop: 2 },
    amount: { flex: 1, borderWidth: 1.4, borderColor: ink, borderRadius: 6, paddingVertical: 8 * f, paddingHorizontal: 9 },
    amountValue: { fontSize: 22 * f, fontFamily: "Helvetica-Bold", lineHeight: 1.15 },
    amountLabel: { fontSize: 11 * f, color: muted },
    contactLabel: { fontSize: 11 * f, color: muted, marginTop: 5 * f },
    blank: { borderBottomWidth: 1.2, borderBottomColor: ink, height: 22 * f, justifyContent: "flex-end" },
    typed: { fontSize: 12 * f, color: ink, paddingBottom: 2 * f },
    trigger: { marginVertical: 3.5 * f },
    co: { marginTop: 12 * f, padding: 9, borderWidth: 2.5, borderColor: ink, fontSize: 11.5 * f, lineHeight: 1.35 },
    bold: { fontFamily: "Helvetica-Bold" },
    disclaimer: { marginTop: 10 * f, fontSize: 8.5, color: muted, lineHeight: 1.3 },
    listLine: { marginTop: 8 * f, fontSize: 9.5, color: muted, lineHeight: 1.3 },
  });

/** What goes on the sheet, in order. Exported so tests can check it against the plan. */
export function fridgeContent(doc: PlanDocument, level: Level = FRIDGE_LEVELS[0], stage?: StageKey) {
  // The amounts and the storm sheet are the printed stage's own (the rules for that many days), like the shopping list beside them.
  const sp = shortPlan(doc, stage);
  const day0Section = sp.staying.find((x) => x.id === "day0");
  const fs = firstScreen(doc);
  const first = fs.items.map((i) => i.title ?? i.text);
  const amounts = sp.stats.filter((st) => ["water", "food", "fuel", "cash"].includes(st.key)).map((st) => ({ value: st.value, label: st.label }));
  const day0 = (day0Section?.blocks.find((b): b is Extract<Block, { type: "checklist" }> => b.type === "checklist")?.items ?? []).slice(0, level.storm).map((i) => i.text);
  const ifThen = (day0Section?.blocks.find((x): x is Extract<Block, { type: "ifthen" }> => x.type === "ifthen")?.rows ?? []).slice(0, level.rules);
  const pets = doc.sections.some((x) => x.id === "pets");
  const contacts = ["Out-of-area contact", "Neighbor (name and phone)", "Meeting place near home", "Meeting place outside the neighborhood", "Doctor / pharmacy", ...(pets ? ["Vet"] : []), "Utility outage line"];
  return { first, heading: fs.title, amounts, day0, ifThen, contacts, subtitle: sp.subtitle };
}

/** The contact lines the household has filled in on the dashboard (the fridge sheet is a download, never an email attachment). */
const TYPED_LINES: Record<string, string[]> = {
  "Out-of-area contact": ["contact-name", "contact-phone"],
  "Meeting place near home": ["meet-near"],
  "Meeting place outside the neighborhood": ["meet-far"],
};
export function FridgeChecklist({ doc, level = FRIDGE_LEVELS[0], stage, planUrl, comms }: { doc: PlanDocument; level?: Level; stage?: StageKey; planUrl?: string; comms?: Record<string, string> }) {
  const s = styles(level.f);
  const typed = (label: string) => (TYPED_LINES[label] ?? []).map((id) => comms?.[id]).filter(Boolean).join(", ");
  const { first, heading, amounts, day0, ifThen, contacts, subtitle } = fridgeContent(doc, level, stage);
  // The shopping list's current stage and where the rest is. No product links of any kind on this sheet.
  const sp = shortPlan(doc, stage);
  const cur = sp.stages[0];
  const listLine = cur ? `Your shopping list (${cur.label}): ${cur.gear.filter((g) => !g.later).length} items, ${totalsLine(listTotals(cur))}.${sp.goFurther ? ` ${GO_FURTHER_LINE}` : ""} The full plan is online${planUrl ? `: ${planUrl}` : "."}` : "";
  const Top = ({ back }: { back?: boolean }) => (
    <View style={s.top}>
      <Text style={s.title}>{labels.checklist}</Text>
      <Text style={s.sub}>{back ? "Back · " : ""}{pdfSafe(subtitle)}</Text>
    </View>
  );
  return (
    <Document title={labels.checklist} author={BRAND.name}>
      {/* FRONT: the first 3 steps, key amounts, contacts */}
      <Page size="LETTER" style={s.page}>
        <Top />
        <Text style={s.duplex}>Print double-sided. The back has the if/then rules, the storm checklist and the carbon monoxide rule.</Text>

        {first.length > 0 ? <Text style={[s.h, { marginTop: 2 }]}>{heading}</Text> : null}
        {first.map((t, i) => (
          <View key={i} style={s.row} wrap={false}>
            <View style={s.bigBox} />
            <Text style={s.first}>{pdfSafe(t)}</Text>
          </View>
        ))}

        {amounts.length > 0 ? (
          <View wrap={false}>
            <Text style={s.h}>Key amounts</Text>
            <View style={s.amounts}>
              {amounts.map((a) => (
                <View key={a.label} style={s.amount}>
                  <Text style={s.amountValue}>{pdfSafe(a.value)}</Text>
                  <Text style={s.amountLabel}>{pdfSafe(a.label)}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {listLine ? <Text style={s.listLine}>{pdfSafe(listLine)}</Text> : null}

        <Text style={s.h}>Emergency contacts</Text>
        {contacts.map((l) => (
          <View key={l} wrap={false}>
            <Text style={s.contactLabel}>{l}</Text>
            <View style={s.blank}>{typed(l) ? <Text style={s.typed}>{pdfSafe(typed(l))}</Text> : null}</View>
          </View>
        ))}
      </Page>

      {/* BACK: if / then, storm coming, carbon monoxide */}
      <Page size="LETTER" style={s.page}>
        <Top back />
        {ifThen.length > 0 ? (
          <View>
            <Text style={[s.h, { marginTop: 4 }]}>If… then…</Text>
            {ifThen.map((r, i) => (
              <Text key={i} style={s.trigger}>
                <Text style={s.bold}>If {pdfSafe(r.if.charAt(0).toLowerCase() + r.if.slice(1))}: </Text>
                {pdfSafe(r.then)}
              </Text>
            ))}
          </View>
        ) : null}

        {day0.length > 0 ? (
          <View>
            <Text style={s.h}>When a storm or outage is coming</Text>
            {day0.map((t, i) => (
              <View key={i} style={s.row} wrap={false}>
                <View style={s.box} />
                <Text style={{ flex: 1 }}>{pdfSafe(t)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={s.co} wrap={false}>
          <Text>
            <Text style={s.bold}>Carbon monoxide: </Text>
            {pdfSafe(CO_RULE)}
          </Text>
        </View>
        <Text style={s.disclaimer}>{pdfSafe(doc.disclaimer)}</Text>
      </Page>
    </Document>
  );
}

/** Exactly two pages: the largest type that fits (see the file header). */
export async function renderFridgeChecklist(doc: PlanDocument, opts: { stage?: StageKey; planUrl?: string; comms?: Record<string, string> } = {}): Promise<Buffer> {
  let out: Buffer = Buffer.alloc(0);
  for (const level of FRIDGE_LEVELS) {
    out = await renderToBuffer(<FridgeChecklist doc={doc} level={level} stage={opts.stage} planUrl={opts.planUrl} comms={opts.comms} />);
    if ((await PDFDocument.load(out)).getPageCount() <= 2) return out;
  }
  return out;
}
