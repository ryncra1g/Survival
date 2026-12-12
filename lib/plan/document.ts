import { z } from "zod";
import { BRAND } from "@/lib/brand";

const LevelOptionSchema = z.object({
  /** "mix" only in the food slot: the recommended mix of food approaches (D7). */
  level: z.enum(["mix", "essential", "standard", "premium"]),
  name: z.string(),
  price: z.string(),
  selected: z.boolean(),
  /** D3: line totals for this level (USD), so Compare options can show the difference and the new total. */
  low: z.number().optional(),
  high: z.number().optional(),
  /** Heavy when full for a household with mobility needs (lb, from the catalog); Compare shows a warning. */
  heavyLb: z.number().optional(),
});
export type LevelOption = z.infer<typeof LevelOptionSchema>;

/** D8: Good to know / To do / To have (lib/plan/kinds.ts). Optional so plans saved before kinds still parse. */
const Kind = z.enum(["know", "do", "have"]);

/** The one plan structure rendered on screen, in the PDF and in the email. */
export const BlockSchema = z.discriminatedUnion("type", [
  z.object({ kind: Kind.optional(), type: z.literal("paragraph"), text: z.string() }),
  z.object({ kind: Kind.optional(), type: z.literal("bullets"), items: z.array(z.string()) }),
  z.object({
    kind: Kind.optional(),
    type: z.literal("checklist"),
    items: z.array(
      z.object({
        id: z.string(),
        text: z.string(),
        /** Visual calm pass: a short title for the step card ("Test or install CO alarms: 3"). The full text stays in
         *  `text` and is shown under "How to do it"; the PDF and email use `text`. Never changes a number. */
        title: z.string().optional(),
        /** One line on why this step matters (shown under the step). Written by code. */
        why: z.string().optional(),
        /** Catalog item ids that can fulfil this step, best first. Renderers show a Buy button for the first one
         *  that is in this plan's gear (so we never sell something the household already has). */
        buy: z.array(z.string()).optional(),
        /** An official resource for this step (state/county site). Never an affiliate link. */
        link: z.object({ label: z.string(), url: z.string().url() }).optional(),
        /** Where in this plan the step is covered (e.g. the shopping list). */
        see: z.object({ label: z.string(), anchor: z.string().regex(/^[a-z0-9-]+$/) }).optional(),
      }),
    ),
  }),
  /** "What you need" strip at the end of a section: catalog items (Buy shown only if in this plan's gear) + official links. */
  z.object({
    kind: Kind.optional(),
    type: z.literal("help"),
    buy: z.array(z.string()),
    links: z.array(z.object({ label: z.string(), url: z.string().url() })),
    note: z.string().optional(),
  }),
  z.object({
    kind: Kind.optional(),
    type: z.literal("table"),
    caption: z.string().optional(),
    columns: z.array(z.string()),
    rows: z.array(z.array(z.string())),
    /** Reference detail shown on the web and in the PDF but left out of the email (keeps it under the clipping limit). */
    detail: z.boolean().optional(),
    /** Fill-in rows: per row, the ids of its text fields (lib/plan/comms.ts), or null. The web shows inputs; the PDF prints what was typed. */
    fill: z.array(z.array(z.string()).nullable()).optional(),
    /** A box to write in by hand: empty cells with room to write. Nothing is typed into the app or stored. */
    blank: z.boolean().optional(),
  }),
  z.object({ kind: Kind.optional(), type: z.literal("ifthen"), rows: z.array(z.object({ if: z.string(), then: z.string() })) }),
  z.object({
    kind: Kind.optional(),
    type: z.literal("callout"),
    tone: z.enum(["danger", "warning", "info"]),
    title: z.string(),
    text: z.string(),
  }),
  z.object({ kind: Kind.optional(), type: z.literal("subheading"), text: z.string() }),
  /** D3b: "No time to buy? Use what you have." Shown only when DIY_TIPS_ENABLED is on (renderers check the flag). */
  z.object({
    kind: Kind.optional(),
    type: z.literal("tips"),
    compact: z.boolean().optional(),
    tips: z.array(z.object({ id: z.string(), situation: z.string(), steps: z.array(z.string()), source: z.object({ label: z.string(), url: z.string().url() }) })),
    dontDo: z.array(z.string()),
  }),
  /** A level chooser for a slot that isn't a single product row (e.g. food: bulk staples vs freeze-dried). */
  z.object({ kind: Kind.optional(), type: z.literal("levelchoice"), group: z.string(), caption: z.string(), levels: z.array(LevelOptionSchema) }),
  /** Gear with optional Buy buttons. Renderers build the tracked link from itemId (/go/<itemId>). */
  z.object({
    kind: Kind.optional(),
    type: z.literal("products"),
    caption: z.string().optional(),
    /** Compact rows (name, qty, price, Buy) for the shopping list; full specs live in Recommended gear. */
    compact: z.boolean().optional(),
    items: z.array(
      z.object({
        itemId: z.string(),
        name: z.string(),
        category: z.string(),
        spec: z.string(),
        models: z.array(z.string()),
        price: z.string(),
        qty: z.string(),
        buyable: z.boolean(),
        /** À la carte: the slot this item fills and every level's price (the chosen one is selected). */
        group: z.string().optional(),
        levels: z.array(LevelOptionSchema).optional(),
        /** One line when the level the person chose is on a longer list ("The standby generator is on your Go further list."). */
        slotNote: z.string().optional(),
        /** An optional extra: shown below the required parts, never counted in a total, a progress count or a card's summary. */
        optional: z.boolean().optional(),
        /** A must-have, for the "Essentials only" view (a display filter only). */
        ess: z.boolean().optional(),
        /** False for Amazon links (not allowed in email/PDF); emails link back to the plan page instead. */
        emailSafe: z.boolean().default(false),
        later: z.boolean(),
      }),
    ),
  }),
]);
export type Block = z.infer<typeof BlockSchema>;

export const SectionSchema = z.object({
  id: z.string(),
  number: z.number(),
  title: z.string(),
  summary: z.string(),
  /** D10: the section card's key number (from the rules engine), e.g. { value: "54 gal", label: "water to store" }. */
  key: z.object({ value: z.string(), label: z.string() }).optional(),
  blocks: z.array(BlockSchema),
});
export type Section = z.infer<typeof SectionSchema>;

/** One line of the shopping list. qty is what is left to buy (need minus have). */
export const GearLineSchema = z.object({
    itemId: z.string(),
    name: z.string(),
    qty: z.number(),
    phase: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    /** Total for this line (price × qty), USD. */
    low: z.number(),
    high: z.number(),
    later: z.boolean(),
    /** What the plan needs of this line, and how many the household already has. qty is what is left to buy. */
    need: z.number().optional(),
    have: z.number().optional(),
    /** A must-have (lib/catalog/essentials.ts): only used by the "Essentials only" view, never by a count or total. */
    ess: z.boolean().optional(),
});

/** Dashboard data: headline numbers with their math, and the gear list with costs. Every number comes from the rules engine. */
export const OverviewSchema = z.object({
  /** The Spending level's label and this plan's gear total. There is no budget to exceed. */
  budget: z.object({ label: z.string(), totalLow: z.number(), totalHigh: z.number(), suppliesCost: z.number().optional() }).optional(),
  stats: z.array(z.object({ key: z.string(), value: z.string(), label: z.string(), math: z.string(), anchor: z.string() })),
  gear: z.array(GearLineSchema),
  /** Optional extras for this plan (never in `gear`, totals or progress); same line shape. */
  optional: z.array(GearLineSchema).optional(),
  /** Space the stored water and food buckets take: the whole plan, and the 3-day kit (cubic feet). */
  space: z
    .object({
      fullCuFt: z.number(),
      kitCuFt: z.number(),
      // Plans saved before the counts existed have only the cubic feet.
      containers: z.number().optional(),
      containerGal: z.number().optional(),
      buckets: z.number().optional(),
      kitContainers: z.number().optional(),
      kitBuckets: z.number().optional(),
    })
    .optional(),
  /** The shopping list at each stage (3 days, 2 weeks, and the optional Go further), each a full list for that horizon. */
  stages: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
        days: z.number(),
        gear: z.array(GearLineSchema),
        optional: z.array(GearLineSchema).optional(),
        totalLow: z.number(),
        totalHigh: z.number(),
        /** The food and supplies lines inside the totals (gear = total - this). */
        suppliesCost: z.number().optional(),
        /**
         * What the short plan, the fridge sheet and the email print for this stage when it is not the plan's own horizon: the
         * header, the key amounts and every section, all built by the rules for this stage's days. The dashboard shows the
         * selected stage from this too, so what is on screen, printed and emailed agree. Absent for the plan's own horizon (the plan itself is that).
         */
        print: z
          .object({
            subtitle: z.string(),
            stats: z.array(z.object({ key: z.string(), value: z.string(), label: z.string(), math: z.string(), anchor: z.string() })),
            sections: z.array(SectionSchema),
          })
          .optional(),
      }),
    )
    .optional(),
  /** Items the household said it already owns (not in the shopping list). Optional: older plans don't have it. */
  owned: z.array(z.object({ itemId: z.string(), name: z.string() })).optional(),
});
export type Overview = z.infer<typeof OverviewSchema>;

export const PlanDocumentSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  generatedAt: z.string(),
  rulesVersion: z.string(),
  writer: z.enum(["template", "llm"]),
  sections: z.array(SectionSchema),
  /** Absent on plans built before the dashboard existed. */
  overview: OverviewSchema.optional(),
  disclaimer: z.string(),
  affiliateDisclosure: z.string().nullable(),
  sources: z.array(z.object({ name: z.string(), url: z.string() })),
});
export type PlanDocument = z.infer<typeof PlanDocumentSchema>;

export const SOURCES = [
  { name: "Ready.gov — Build a Kit & Make a Plan", url: "https://www.ready.gov/kit" },
  { name: "FEMA — Preparedness resources", url: "https://www.fema.gov/emergency-managers/individuals-communities" },
  { name: "CDC — Carbon monoxide poisoning prevention", url: "https://www.cdc.gov/carbon-monoxide/about/index.html" },
  { name: "CDC — Power outages & food/water safety", url: "https://www.cdc.gov/natural-disasters/response/what-to-do-protect-yourself-during-a-power-outage.html" },
  { name: "American Red Cross — Emergency preparedness", url: "https://www.redcross.org/get-help/how-to-prepare-for-emergencies.html" },
  { name: "EPA — Emergency disinfection of drinking water", url: "https://www.epa.gov/ground-water-and-drinking-water/emergency-disinfection-drinking-water" },
  { name: "FoodSafety.gov — Food safety during power outages", url: "https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage" },
];

export const DISCLAIMER =
  `${BRAND.name} provides general preparedness guidance, not professional, medical, legal or electrical advice. ` +
  "Follow official instructions from local emergency management. Quantities are planning estimates. " +
  "Prices and products change — check current specs, recalls and reviews before you buy.";
