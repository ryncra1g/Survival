import React from "react";
import { Document, Font, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Block, PlanDocument } from "@/lib/plan/document";
import { BRAND } from "@/lib/brand";
import { labels } from "@/lib/brandLabels";
import { KIND_LABEL, kindLabelsAt } from "@/lib/plan/kinds";
import { CHAPTER_ICON, ICON_PATHS, SECTION_ICON, type IconName } from "@/lib/icons";
import { groupIntoChapters } from "@/lib/plan/chapters";
import { firstScreen, howToText, REASSURANCE } from "@/lib/plan/nextSteps";
import { STAGE } from "@/lib/plan/priority";
import { groupByKit } from "@/lib/catalog/kitGroups";
import { alsoInFullPlan, FULL_PLAN_LINE, GO_FURTHER_LINE, shortBlocks, shortPlan, type ShortPlan, type StageKey } from "@/lib/plan/short";
import { listTotals, totalsLine, usdRange } from "@/lib/plan/format";

/**
 * Server-side PDF of the same PlanDocument structure. Uses built-in Helvetica (no font fetch).
 * Off-site design pass: page 1 mirrors the web's first screen; chapters and icons as on the web; 11pt body text with
 * more white space; prints well in black and white (dark ink, light tints, callouts marked by weight and a label).
 */
// No hyphenation: "batter-ies" is harder to read at arm's length (the fridge sheet imports this module too).
Font.registerHyphenationCallback((word) => [word]);

const ink = "#14202c";
const muted = "#4a5663";
const line = "#cfd5dc";
const brand = "#1e3a5c";
const tint = "#eef2f6";
const tone = { danger: "#7a1d14", warning: "#5c3a00", info: "#1e3a5c" };
/** Recommended gear: its section number and item ids, for the pointers that replace repeated product tables. Passed by prop. */
type GearRef = { number: string; ids: Set<string> };

const s = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 60, paddingHorizontal: 54, fontSize: 11, fontFamily: "Helvetica", color: ink, lineHeight: 1.5 },
  brand: { fontSize: 11, color: brand, fontFamily: "Helvetica-Bold" },
  h1: { fontSize: 24, fontFamily: "Helvetica-Bold", marginTop: 8, marginBottom: 4, lineHeight: 1.2 },
  sub: { fontSize: 11, color: muted, marginTop: 2, marginBottom: 4 },
  disclaimer: { fontSize: 9.5, color: muted, borderWidth: 1, borderColor: line, padding: 8, marginBottom: 10 },
  reassure: { fontSize: 14, fontFamily: "Helvetica-Bold", marginTop: 12, marginBottom: 2, lineHeight: 1.3 },
  start: { fontSize: 16, fontFamily: "Helvetica-Bold", marginTop: 8, marginBottom: 2 },
  startNote: { fontSize: 11, color: muted, marginBottom: 6 },
  card: { borderWidth: 1, borderColor: line, borderRadius: 6, paddingVertical: 7, paddingHorizontal: 10, marginVertical: 3 },
  cardTitle: { fontSize: 12.5, fontFamily: "Helvetica-Bold", lineHeight: 1.35 },
  how: { fontSize: 10.5, marginTop: 2, lineHeight: 1.4 },
  howLabel: { fontFamily: "Helvetica-Bold", color: muted, fontSize: 8.5, letterSpacing: 0.4, marginTop: 5 },
  week: { fontSize: 14, fontFamily: "Helvetica-Bold", marginTop: 16, marginBottom: 4 },
  chapter: { flexDirection: "row", alignItems: "center", marginTop: 26, marginBottom: 2, paddingTop: 10, borderTopWidth: 2, borderTopColor: brand },
  chapterText: { fontSize: 20, fontFamily: "Helvetica-Bold", color: brand, marginLeft: 8 },
  h2: { flexDirection: "row", alignItems: "center", marginTop: 18, marginBottom: 6 },
  h2Text: { fontSize: 15, fontFamily: "Helvetica-Bold", marginLeft: 6 },
  summary: { fontSize: 11, backgroundColor: tint, padding: 10, marginBottom: 8, borderRadius: 4 },
  p: { marginVertical: 4 },
  subheading: { fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 3 },
  bulletRow: { flexDirection: "row", marginVertical: 2 },
  bulletDot: { width: 12 },
  checkRow: { flexDirection: "row", marginVertical: 3, alignItems: "flex-start" },
  box: { width: 10, height: 10, flexShrink: 0, borderWidth: 1.2, borderColor: ink, marginRight: 8, marginTop: 3 },
  caption: { fontFamily: "Helvetica-Bold", color: muted, fontSize: 10, marginTop: 8, marginBottom: 3 },
  table: { borderTopWidth: 1, borderTopColor: line, marginVertical: 4, fontSize: 10 },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: line },
  th: { fontFamily: "Helvetica-Bold", backgroundColor: tint },
  td: { padding: 4, flexGrow: 1, flexShrink: 1, width: 1 },
  callout: { borderLeftWidth: 2, borderColor: ink, backgroundColor: tint, padding: 8, marginVertical: 6 },
  kind: { fontFamily: "Helvetica-Bold", fontSize: 8, color: muted, marginTop: 8, marginBottom: 2, letterSpacing: 0.5 },
  link: { color: tone.info, fontSize: 9.5 },
  footer: { position: "absolute", bottom: 24, left: 54, right: 54, fontSize: 8.5, color: muted, textAlign: "center" },
});

/** Where a URL may wrap: after each "/", "?", "&", "=", "#" or "-" (an existing hyphen). Joined, the pieces are the URL, unchanged. */
export const urlParts = (url: string): string[] => url.split(/(?<=[/?&=#-])/);

/**
 * A source line whose long URL wraps cleanly: the URL is cut after each "/", "?", "&", "=" or "#" and each piece is its
 * own flex item, so it breaks between pieces (no hyphen added inside the address, none run off the page).
 */
function SourceLine({ label, url, style }: { label: string; url: string; style?: { marginTop?: number } }) {
  const parts = urlParts(url);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", ...(style ?? {}) }} wrap={false}>
      <Text style={s.link}>{`${pdfSafe(label)}: `}</Text>
      {parts.map((p, i) => (
        <Text key={i} style={s.link}>{p}</Text>
      ))}
    </View>
  );
}

/**
 * A source on the first page: the source's name as the link text, and the address in small type underneath, wrapping.
 * (A long address no longer runs to several lines of body-size text, so all of "Start with these 3" fits on page 1.)
 */
function LinkLabel({ label, url, style }: { label: string; url: string; style?: { marginTop?: number } }) {
  return (
    <View style={style} wrap={false}>
      <Text style={s.link}>{pdfSafe(label)}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {urlParts(url).map((p, i) => (
          <Text key={i} style={{ fontSize: 7.5, color: muted, lineHeight: 1.25 }}>{p}</Text>
        ))}
      </View>
    </View>
  );
}

/** Helvetica only covers WinAnsi; map the few symbols we use that it lacks. */
export const pdfSafe = (t: string) => t.replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/→/g, "->").replace(/☐/g, "[ ]").replace(/[  ]/g, " ");

function Table({ columns, rows, widths, blank }: { columns: string[]; rows: string[][]; widths?: number[]; blank?: boolean }) {
  const w = (i: number) => (widths ? { flexGrow: widths[i] } : {});
  return (
    <View style={s.table}>
      <View style={[s.tr, s.th]} wrap={false} minPresenceAhead={40}>
        {columns.map((c, i) => (
          <Text key={i} style={[s.td, w(i)]}>{pdfSafe(c)}</Text>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={blank ? [s.tr, { minHeight: 28 }] : s.tr} wrap={false}>
          {r.map((cell, ci) => (
            <Text key={ci} style={[s.td, w(ci)]}>{pdfSafe(cell)}</Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Each official link prints once per section (like the email), so a link repeated in 9 steps doesn't fill pages. */
function BlockView({ b, seen, sectionId, gear }: { b: Block; seen: Set<string>; sectionId: string; gear: GearRef }) {
  const first = (url: string) => (seen.has(url) ? false : (seen.add(url), true));
  switch (b.type) {
    case "paragraph":
      return <Text style={s.p}>{pdfSafe(b.text)}</Text>;
    case "subheading":
      return <Text style={s.subheading}>{pdfSafe(b.text)}</Text>;
    case "bullets":
      return (
        <View>
          {b.items.map((t, i) => (
            <View key={i} style={s.bulletRow} wrap={false}>
              <Text style={s.bulletDot}>•</Text>
              <Text style={{ flex: 1 }}>{pdfSafe(t)}</Text>
            </View>
          ))}
        </View>
      );
    case "checklist":
      return (
        <View>
          {b.items.map((it) => (
            <View key={it.id} style={s.checkRow} wrap={false}>
              <View style={s.box} />
              <View style={{ flex: 1 }}>
                <Text>{pdfSafe(it.text)}</Text>
                {it.link && first(it.link.url) ? <SourceLine label={it.link.label} url={it.link.url} /> : null}
              </View>
            </View>
          ))}
        </View>
      );
    case "table": {
      const widths = b.columns.length === 4 && b.columns[1] === "Look for" ? [3, 5, 3, 2] : b.columns.length === 2 ? [2, 5] : undefined;
      return (
        <View>
          {b.caption ? <Text style={s.caption} minPresenceAhead={60}>{pdfSafe(b.caption)}</Text> : null}
          <Table columns={b.columns} rows={b.rows} widths={widths} blank={b.blank} />
        </View>
      );
    }
    case "ifthen":
      return <Table columns={["If…", "Then…"]} rows={b.rows.map((r) => [r.if, r.then])} widths={[4, 5]} />;
    case "products":
      // The compact shopping list in the Priority list repeats "Recommended gear" (the web does the same): one line.
      if (b.compact) return <Text style={s.p}>Your shopping list, with prices, is under Recommended gear in section {gear.number}.</Text>;
      // Items already listed in Recommended gear (with their levels and prices) aren't printed a second time elsewhere.
      if (sectionId !== "gear") {
        const rest = b.items.filter((i) => !gear.ids.has(i.itemId));
        if (rest.length === 0) return <Text style={s.p}>{b.caption ? `${pdfSafe(b.caption)}: ` : ""}these are in Recommended gear, section {gear.number}.</Text>;
        if (rest.length < b.items.length) b = { ...b, items: rest };
      }
      return (
        <View>
          {b.caption ? <Text style={s.caption} minPresenceAhead={60}>{pdfSafe(b.caption)}</Text> : null}
          <Table
            columns={["Item", "Look for", "Examples", "Price"]}
            rows={groupByKit(b.items).flatMap((g) => {
              const row = (i: Extract<Block, { type: "products" }>["items"][number], indent: boolean) => [
                `${indent ? "   - " : `${i.category}: `}${i.name}${i.qty ? ` ${i.qty}` : ""}${i.later ? " (set aside for later)" : ""}${i.optional ? " (optional)" : ""}`,
                i.spec + (i.levels ? `\nLevels: ${i.levels.map((l) => `${l.selected ? "[x] " : ""}${l.level[0].toUpperCase() + l.level.slice(1)} ${l.price}`).join(" · ")}` : ""),
                i.models.join("; "),
                i.price,
              ];
              // One kit = a group line, then its parts indented (each part is its own item to buy).
              return g.kind === "row" ? [row(g.row, false)] : [[`${g.kit.name} (${g.rows.filter((r) => !r.optional).length} items)`, g.kit.why, "", ""], ...g.rows.map((r) => row(r, true))];
            })}
            widths={[3, 5, 3, 2]}
          />
        </View>
      );
    case "help":
    {
      const links = b.links.filter((l) => first(l.url));
      return links.length || b.note ? (
        <View wrap={false} style={{ marginTop: 6 }}>
          <Text style={s.caption}>What you need</Text>
          {b.note ? <Text style={s.p}>{pdfSafe(b.note)}</Text> : null}
          {links.map((l) => (
            <SourceLine key={l.url} label={l.label} url={l.url} />
          ))}
        </View>
      ) : null;
    }
    case "levelchoice":
      return (
        <View>
          <Text style={s.caption} minPresenceAhead={60}>{pdfSafe(b.caption)}</Text>
          {b.levels.map((l) => (
            <Text key={l.level} style={s.p}>{l.selected ? "[x] " : "[ ] "}{pdfSafe(l.name)}: {pdfSafe(l.price)}</Text>
          ))}
        </View>
      );
    case "callout":
      // Black-and-white safe: a safety warning is marked by a thick rule and a "SAFETY" label, not by its color.
      return (
        <View style={[s.callout, { borderLeftColor: tone[b.tone], borderLeftWidth: b.tone === "danger" ? 5 : 2 }]} wrap={false}>
          {b.tone === "danger" ? <Text style={[s.kind, { marginTop: 0 }]}>SAFETY</Text> : null}
          <Text>
            <Text style={{ fontFamily: "Helvetica-Bold", color: tone[b.tone] }}>{pdfSafe(b.title)}. </Text>
            {pdfSafe(b.text)}
          </Text>
        </View>
      );
  }
}

/**
 * UX-7 / off-site pass: the PDF follows the web's chapter order (Do now, Supplies, Power & heat, People & plans), so the
 * Priority list comes first. Sections keep the plan's own numbers, because the text refers to them ("section 5").
 */
export function pdfChapters(doc: PlanDocument) {
  return groupIntoChapters(doc.sections);
}
/** The sections in the order the PDF renders them (tests/priority.test.ts checks this order). */
export function pdfSections(doc: PlanDocument): PlanDocument["sections"] {
  return pdfChapters(doc).flatMap((ch) => ch.items);
}

/** The same line icon as on the web (lib/icons.ts), in the brand blue (prints dark grey in black and white). */
function PdfIcon({ name, size = 14 }: { name: IconName; size?: number }) {
  return (
    <Svg viewBox="0 0 24 24" style={{ width: size, height: size }}>
      <Path d={ICON_PATHS[name]} stroke={brand} strokeWidth={1.75} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}


/** Page 1: the web's first screen on paper. The reassurance, the first 3 with their how-to, then the rest of This week. */
function FirstPage({ fs, short = false }: { fs: ReturnType<typeof firstScreen>; short?: boolean }) {
  // The web's own rules: the same steps, heading and note as the first screen (code review).
  const first = fs.items;
  if (!first.length) return null;
  const rest = short ? [] : fs.week.filter((it) => !first.includes(it));
  return (
    <View>
      <Text style={s.reassure}>{REASSURANCE}</Text>
      <Text style={s.start}>{fs.title}</Text>
      {fs.note ? <Text style={s.startNote}>{fs.note}</Text> : null}
      {first.map((it) => (
        <View key={it.id} style={s.card} wrap={false}>
          <View style={{ flexDirection: "row" }}>
            <View style={[s.box, { width: 12, height: 12, marginTop: 2.5 }]} />
            <Text style={[s.cardTitle, { flex: 1 }]}>{pdfSafe(it.title ?? it.text)}</Text>
          </View>
          {/* "HOW TO DO IT" only when there is something under it (code review). */}
          {howToText(it) || it.why || it.link ? (
          <View style={{ marginLeft: 20 }}>
            <Text style={s.howLabel}>HOW TO DO IT</Text>
            {howToText(it) ? <Text style={s.how}>{pdfSafe(howToText(it)!)}</Text> : null}
            {it.why ? <Text style={[s.how, { color: muted }]}>{pdfSafe(it.why)}</Text> : null}
            {it.link ? <LinkLabel label={it.link.label} url={it.link.url} style={{ marginTop: 3 }} /> : null}
          </View>
          ) : null}
        </View>
      ))}
      {rest.length > 0 ? (
        <View>
          <Text style={s.week}>The rest of {STAGE.week.toLowerCase()}</Text>
          {rest.map((it) => (
            <View key={it.id} style={s.checkRow} wrap={false}>
              <View style={s.box} />
              <View style={{ flex: 1 }}>
                <Text>{pdfSafe(it.text)}</Text>
                {it.link ? <SourceLine label={it.link.label} url={it.link.url} /> : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The priority list without its This week heading and checklists, which are on page 1 (priorityItems reads exactly
 * the checklists between the "This week" heading and the next heading). Anything else stays; with no This week
 * heading, nothing changes.
 */
function withoutWeek(blocks: Block[], onPage1: boolean): Block[] {
  const at = blocks.findIndex((b) => b.type === "subheading" && b.text === STAGE.week);
  if (!onPage1 || at < 0) return blocks;
  const end = blocks.findIndex((b, i) => i > at && b.type === "subheading");
  const stop = end < 0 ? blocks.length : end;
  return blocks.flatMap((b, i): Block[] => (i === at ? [{ type: "paragraph", text: "This week's steps are at the start of this plan." }] : i > at && i < stop && b.type === "checklist" ? [] : [b]));
}

export function PlanPdf({ doc, diyTips = false }: { doc: PlanDocument; diyTips?: boolean }) {
  const gearSection = doc.sections.find((x) => x.id === "gear");
  const gear: GearRef = { number: String(gearSection?.number ?? ""), ids: new Set<string>() };
  for (const b of gearSection?.blocks ?? []) if (b.type === "products") for (const i of b.items) gear.ids.add(i.itemId);
  const fs = firstScreen(doc);
  return (
    <Document title={labels.report} author={BRAND.name} subject="Emergency preparedness plan">
      <Page size="LETTER" style={s.page} wrap>
        <Text style={s.brand}>{labels.report}</Text>
        <Text style={s.h1}>{pdfSafe(doc.title)}</Text>
        <Text style={s.sub}>{pdfSafe(doc.subtitle)} · Generated {doc.generatedAt.slice(0, 10)}</Text>
        <Text style={{ fontSize: 9.5, color: muted }}>General guidance, not professional advice. Full disclaimer and sources at the end.</Text>
        <FirstPage fs={fs} />
        {pdfChapters(doc).map((ch, ci) => (
          // The plan proper starts on a new page, after the first-steps page.
          <View key={ch.id} break={ci === 0}>
            <View style={s.chapter} minPresenceAhead={80}>
              <PdfIcon name={CHAPTER_ICON[ch.id] ?? "checklist"} size={20} />
              <Text style={s.chapterText}>{ch.title}</Text>
            </View>
            {ch.items.map((sec) => {
              const blocks = sec.id === "priorities" ? withoutWeek(sec.blocks, fs.items.length > 0) : sec.blocks;
              const seen = new Set<string>();
              const labels = kindLabelsAt(blocks);
              return (
                <View key={sec.id}>
                  <View style={s.h2} minPresenceAhead={60}>
                    {SECTION_ICON[sec.id] ? <PdfIcon name={SECTION_ICON[sec.id]} /> : null}
                    <Text style={s.h2Text}>
                      {sec.number}. {pdfSafe(sec.title)}
                    </Text>
                  </View>
                  <Text style={s.summary}>{pdfSafe(sec.summary)}</Text>
                  {blocks.map((b, i) => (
                    <View key={i}>
                      {labels[i] ? <Text style={s.kind}>{KIND_LABEL[labels[i]].toUpperCase()}</Text> : null}
                      {b.type === "tips" ? diyTips && <TipsPdf b={b} /> : <BlockView b={b} seen={seen} sectionId={sec.id} gear={gear} />}
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
        ))}
        <Text style={[s.h2Text, { marginTop: 24, marginLeft: 0 }]}>Sources &amp; disclaimers</Text>
        <Text style={s.disclaimer}>{pdfSafe(doc.disclaimer)}</Text>
        {doc.affiliateDisclosure ? <Text style={s.disclaimer}>Affiliate disclosure: {pdfSafe(doc.affiliateDisclosure)}</Text> : null}
        {doc.sources.map((src) => (
          <Text key={src.url} style={s.p}>
            {src.name} — {src.url}
          </Text>
        ))}
        <Text style={s.footer} fixed>{BRAND.name} · General guidance, not professional advice</Text>
      </Page>
    </Document>
  );
}

/**
 * Stamps "Page X of Y" on every page after rendering. react-pdf 4.9's dynamic `render` prop either
 * crashes ("unsupported number") or draws nothing in a long wrapped document, so we post-process instead.
 */
export async function addPageNumbers(pdf: Uint8Array): Promise<Buffer> {
  const out = await PDFDocument.load(pdf, { updateMetadata: false });
  const font = await out.embedFont(StandardFonts.Helvetica);
  const pages = out.getPages();
  pages.forEach((page, i) => {
    const label = `Page ${i + 1} of ${pages.length}`;
    const size = 8.5;
    const { width } = page.getSize();
    page.drawText(label, { x: width - 54 - font.widthOfTextAtSize(label, size), y: 24, size, font, color: rgb(0.29, 0.34, 0.39) });
  });
  return Buffer.from(await out.save());
}

/** D3b tips box; rendered only when DIY_TIPS_ENABLED is on (the caller passes it). */
function TipsPdf({ b }: { b: Extract<Block, { type: "tips" }> }) {
  return (
    <View style={s.callout}>
      <Text style={s.subheading}>No time to buy? Use what you have</Text>
      {b.tips.map((t) => (
        <Text key={t.id} style={s.p}>
          {pdfSafe(`${t.situation} ${t.steps.join(" ")} (${t.source.label}: ${t.source.url})`)}
        </Text>
      ))}
      {b.dontDo.length > 0 ? <Text style={s.p}>{pdfSafe(`Don't do this: ${b.dontDo.join(" ")}`)}</Text> : null}
    </View>
  );
}

/** The fill-in lines on the contacts page (the same ones as the fridge sheet). */
const CONTACT_LINES = ["Out-of-area contact", "Neighbor (name and phone)", "Meeting place near home", "Meeting place outside the neighborhood", "Doctor / pharmacy", "Utility outage line"];

/**
 * The short plan, printed by default (PR 7): the first 3, key amounts, contacts, staying home, leaving home, safety and the
 * shopping list for the default stages. No product links of any kind; the complete plan is online.
 */
export function ShortPlanPdf({ doc, sp, planUrl, diyTips = false }: { doc: PlanDocument; sp: ShortPlan; planUrl?: string; diyTips?: boolean }) {
  const stage = sp.stages[0];
  const others = sp.stages.slice(1);
  const gear = (stage?.gear ?? []).filter((g) => !g.later);
  const later = (stage?.gear ?? []).filter((g) => g.later).length;
  const pets = doc.sections.some((x) => x.id === "pets");
  const chapter = (title: string, icon: IconName, secs: PlanDocument["sections"], breakBefore = false) =>
    secs.length ? (
      <View break={breakBefore}>
        <View style={s.chapter} minPresenceAhead={80}>
          <PdfIcon name={icon} size={20} />
          <Text style={s.chapterText}>{title}</Text>
        </View>
        {secs.map((sec) => {
          const seen = new Set<string>();
          const blocks = shortBlocks(sec.blocks, diyTips);
          const labels = kindLabelsAt(blocks);
          return (
            <View key={sec.id}>
              <View style={s.h2} minPresenceAhead={60}>
                {SECTION_ICON[sec.id] ? <PdfIcon name={SECTION_ICON[sec.id]} /> : null}
                <Text style={s.h2Text}>{pdfSafe(sec.title)}</Text>
              </View>
              <Text style={s.summary}>{pdfSafe(sec.summary)}</Text>
              {blocks.map((b, i) => (
                <View key={i}>
                  {labels[i] ? <Text style={s.kind}>{KIND_LABEL[labels[i]].toUpperCase()}</Text> : null}
                  {b.type === "tips" ? diyTips && <TipsPdf b={b} /> : <BlockView b={b} seen={seen} sectionId={sec.id} gear={{ number: "", ids: new Set() }} />}
                </View>
              ))}
            </View>
          );
        })}
      </View>
    ) : null;
  return (
    <Document title={`${labels.report} (short)`} author={BRAND.name} subject="Emergency preparedness plan, short version">
      <Page size="LETTER" style={s.page} wrap>
        <Text style={s.brand}>{labels.report}</Text>
        <Text style={s.h1}>{pdfSafe(doc.title)}</Text>
        <Text style={s.sub}>{pdfSafe(sp.subtitle)} · Generated {doc.generatedAt.slice(0, 10)}</Text>
        <Text style={{ fontSize: 9.5, color: muted }}>General guidance, not professional advice. {pdfSafe(FULL_PLAN_LINE)}{planUrl ? ":" : "."}</Text>
        {planUrl ? <SourceLine label="Full plan" url={planUrl} style={{ marginTop: 2 }} /> : null}
        <FirstPage fs={sp.first} short />

        {sp.stats.length > 0 ? (
          <View>
            <View style={s.chapter} minPresenceAhead={80}>
              <PdfIcon name="checklist" size={20} />
              <Text style={s.chapterText}>Key amounts</Text>
            </View>
            <Table columns={["What", "Amount", "How we got it"]} rows={sp.stats.map((x) => [x.label, x.value, x.math])} widths={[3, 2, 5]} />
          </View>
        ) : null}

        <View wrap={false}>
          <View style={s.chapter}>
            <PdfIcon name="comms" size={20} />
            <Text style={s.chapterText}>Contacts</Text>
          </View>
          {[...CONTACT_LINES.slice(0, 4), ...(pets ? ["Vet"] : []), CONTACT_LINES[4]].map((l) => (
            <View key={l}>
              <Text style={{ fontSize: 10.5, color: muted, marginTop: 8 }}>{l}</Text>
              <View style={{ borderBottomWidth: 1, borderBottomColor: ink, height: 18 }} />
            </View>
          ))}
        </View>

        {chapter("Staying home", "heat", sp.staying, true)}
        {chapter("Leaving home", "evacuation", sp.leaving)}

        {sp.safety.length > 0 ? (
          <View>
            <View style={s.chapter} minPresenceAhead={80}>
              <PdfIcon name="security" size={20} />
              <Text style={s.chapterText}>Safety</Text>
            </View>
            {sp.safety.map((b, i) => (
              <BlockView key={i} b={b} seen={new Set()} sectionId="safety" gear={{ number: "", ids: new Set() }} />
            ))}
          </View>
        ) : null}

        {stage ? (
          <View>
            <View style={s.chapter} minPresenceAhead={80}>
              <PdfIcon name="gear" size={20} />
              <Text style={s.chapterText}>Shopping list: {stage.label}</Text>
            </View>
            <Text style={s.p}>
              {gear.length} items to buy, {totalsLine(listTotals(stage))}. Prices are estimates. Each stage includes the one before it.
            </Text>
            <Table columns={["Item", "Buy", "Est. cost"]} rows={gear.map((g) => [g.name, String(g.qty), usdRange(g.low, g.high)])} widths={[6, 1, 2]} />
            {later > 0 ? <Text style={s.p}>{later} more {later === 1 ? "item is" : "items are"} set aside for later (in the full plan).</Text> : null}
            {others.map((o) => (
              <Text key={o.key} style={s.p}>
                {o.label}: {o.gear.filter((g) => !g.later).length} items, {totalsLine(listTotals(o))}.
              </Text>
            ))}
          </View>
        ) : null}

        {sp.goFurther ? <Text style={s.p}>{GO_FURTHER_LINE}</Text> : null}
        {sp.omittedTitles.length ? <Text style={s.p}>{pdfSafe(alsoInFullPlan(sp.omittedTitles))}</Text> : null}
        <Text style={[s.h2Text, { marginTop: 24, marginLeft: 0 }]}>Sources &amp; disclaimers</Text>
        <Text style={s.disclaimer}>{pdfSafe(doc.disclaimer)}</Text>
        {doc.sources.map((src) => (
          <Text key={src.url} style={[s.p, { fontSize: 9.5 }]}>
            {pdfSafe(src.name)} — {src.url}
          </Text>
        ))}
        <Text style={s.footer} fixed>{BRAND.name} · Short plan · General guidance, not professional advice</Text>
      </Page>
    </Document>
  );
}

/**
 * The PDF. By default the short plan (about 12 pages or fewer, even for the largest household); `full` is the complete plan
 * ("Download the full plan"). `stage` is the household's current shopping-list choice; `planUrl` is where the full plan is.
 */
export async function renderPlanPdf(doc: PlanDocument, opts: { diyTips?: boolean; full?: boolean; stage?: StageKey; planUrl?: string } = {}): Promise<Buffer> {
  const el = opts.full ? <PlanPdf doc={doc} diyTips={!!opts.diyTips} /> : <ShortPlanPdf doc={doc} sp={shortPlan(doc, opts.stage)} planUrl={opts.planUrl} diyTips={!!opts.diyTips} />;
  return addPageNumbers(await renderToBuffer(el));
}
