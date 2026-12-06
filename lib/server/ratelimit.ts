import "server-only";
import { headers } from "next/headers";
import { store } from "./store";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
}

export const LIMITS = {
  // Generous per IP: mobile carriers put many phones behind one address (CGNAT). Turnstile stops bots; per-email limits stop abuse.
  signupPerIpHour: 30,
  startPerIpHour: 30,
  loginPerEmailHour: 5,
  generatePerUserDay: 8,
  generatePerIpHour: 20,
  saveAnswersPerIpMinute: 120,
  // "Copy for your AI assistant" clicks: generous, they only stop scripted floods.
  aiCopyPerNonceHour: 30,
  aiCopyPerIpHour: 120,
  // Buy-link clicks counted per address. Over it, the visitor still goes to the store; the click just isn't counted.
  goClicksPerIpHour: 60,
  goDuplicateWindowSec: 10,
};

export async function limit(key: string, max: number, windowSec: number): Promise<boolean> {
  return store.rateLimit(key, max, windowSec);
}
