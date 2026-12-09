import { foodGuide } from "./food";
import { generatorGuide } from "./generator";
import { goBagGuide } from "./goBag";
import { leaveGuide } from "./leave";
import { outageGuide } from "./outage";
import { safeWaterGuide } from "./safeWater";
import { waterGuide } from "./water";
import type { Guide } from "./types";

/** Every guide, in the order the index shows them. */
export const GUIDES: Guide[] = [waterGuide, foodGuide, outageGuide, generatorGuide, safeWaterGuide, goBagGuide, leaveGuide];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
export const guidePath = (slug: string) => `/guides/${slug}`;
