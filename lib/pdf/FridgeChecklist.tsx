import React from "react";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { Block, PlanDocument } from "@/lib/plan/document";
import { CO_RULE } from "@/lib/safety/required";
import { pdfSafe } from "./PlanPdf";
import { BRAND } from "@/lib/brand";
import { firstScreen } from "@/lib/plan/nextSteps";

/**
 * "Put it on the fridge" sheet (off-site design pass): two sides, readable from arm's length, black-and-white safe.
 *   Front: the first 3 steps, the key amounts and the emergency contacts with blanks to fill in.
 *   Back:  the If… then… rules, "When a storm or outage is coming", and the carbon monoxide rule.
 * Large type, real checkboxes, black ink on white; nothing relies on color. tests/offsite.test.ts checks it is
 * exactly two pages for every persona.
 */
const ink = "#111111";
const muted = "#444444";
export const DAY0_ON_FRIDGE = 7;
export const TRIGGERS_ON_FRIDGE = 7;

const s = StyleSheet.create({
  page: { paddingVertical: 32, paddingHorizontal: 40, fontSize: 12, fontFamily: "Helvetica", color: ink, lineHeight: 1.3 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 2, borderBottomColor: ink, paddingBottom: 6, marginBottom: 6 },
  title: { fontSize: 28, fontFamily: "Helvetica-Bold", lineHeight: 1.1 },
  sub: { fontSize: 10.5, color: muted, maxWidth: 230, textAlign: "right" },
  duplex: { fontSize: 9, color: muted, marginBottom: 8 },
  h: { fontSize: 16, fontFamily: "Helvetica-Bold", marginTop: 11, marginBottom: 5 },
  row: { flexDirection: "row", marginVertical: 3, alignItems: "flex-start" },
  bigBox: { width: 18, height: 18, flexShrink: 0, borderWidth: 2, borderColor: ink, marginRight: 12, marginTop: 1 },
  box: { width: 13, height: 13, flexShrink: 0, borderWidth: 1.6, borderColor: ink, marginRight: 9, marginTop: 2 },
  first: { fontSize: 16, fontFamily: "Helvetica-Bold", flex: 1 },
  amounts: { flexDirection: "row", gap: 8, marginTop: 2 },
  amount: { flex: 1, borderWidth: 1.4, borderColor: ink, borderRadius: 6, paddingVertical: 8, paddingHorizontal: 9 },
  amountValue: { fontSize: 22, fontFamily: "Helvetica-Bold", lineHeight: 1.15 },
  amountLabel: { fontSize: 11, color: muted },
  contactLabel: { fontSize: 11, color: muted, marginTop: 5 },
  blank: { borderBottomWidth: 1.2, borderBottomColor: ink, height: 22 },
  trigger: { marginVertical: 3.5 },
  co: { marginTop: 12, padding: 9, borderWidth: 2.5, borderColor: ink, fontSize: 11.5, lineHeight: 1.35 },
  bold: { fontFamily: "Helvetica-Bold" },
  disclaimer: { marginTop: 10, fontSize: 8.5, color: muted, lineHeight: 1.3 },
});

const firstChecklist = (doc: PlanDocument, sectionId: string) =>
  doc.sections.find((x) => x.id === sectionId)?.blocks.find((b): b is Extract<Block, { type: "checklist" }> => b.type === "checklist")?.items ?? [];
const triggers = (doc: PlanDocument) => doc.sections.find((x) => x.id === "day0")?.blocks.find((x): x is Extract<Block, { type: "ifthen" }> => x.type === "ifthen")?.rows ?? [];

/** What goes on the sheet, in order. Exported so tests can check it against the plan. */
export function fridgeContent(doc: PlanDocument) {
  const fs = firstScreen(doc);
  const first = fs.items.map((i) => i.title ?? i.text);
  const amounts = (doc.overview?.stats ?? []).filter((st) => ["water", "food", "fuel", "cash"].includes(st.key)).map((st) => ({ value: st.value, label: st.label }));
  const day0 = firstChecklist(doc, "day0").slice(0, DAY0_ON_FRIDGE).map((i) => i.text);
  const ifThen = triggers(doc).slice(0, TRIGGERS_ON_FRIDGE);
  const pets = doc.sections.some((x) => x.id === "pets");
  const contacts = ["Out-of-area contact", "Meeting place near home", "Meeting place outside the neighborhood", "Doctor / pharmacy", ...(pets ? ["Vet"] : []), "Utility outage line"];
  return { first, heading: fs.title, amounts, day0, ifThen, contacts };
}

export function FridgeChecklist({ doc }: { doc: PlanDocument }) {
  const { first, heading, amounts, day0, ifThen, contacts } = fridgeContent(doc);
  const Top = ({ back }: { back?: boolean }) => (
    <View style={s.top}>
      <Text style={s.title}>Emergency checklist</Text>
      <Text style={s.sub}>{back ? "Back · " : ""}{pdfSafe(doc.subtitle)}</Text>
    </View>
  );
  return (
    <Document title={`${BRAND.name} fridge checklist`} author={BRAND.name}>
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

        <Text style={s.h}>Emergency contacts</Text>
        {contacts.map((l) => (
          <View key={l} wrap={false}>
            <Text style={s.contactLabel}>{l}</Text>
            <View style={s.blank} />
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

export async function renderFridgeChecklist(doc: PlanDocument): Promise<Buffer> {
  return renderToBuffer(<FridgeChecklist doc={doc} />);
}
