import { foodGuide } from "./food";
import { outageGuide } from "./outage";
import { waterGuide } from "./water";
import type { Guide } from "./types";

/** Every guide, in the order the index shows them. */
export const GUIDES: Guide[] = [waterGuide, foodGuide, outageGuide];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
export const guidePath = (slug: string) => `/guides/${slug}`;
