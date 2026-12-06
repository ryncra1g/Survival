import { describe, expect, it } from "vitest";
import { buyUrl, emailSafeBuyUrl, isAmazon } from "@/lib/affiliate";
import { SEED_CATALOG } from "@/lib/catalog/seed";
import { catIn, catOut } from "@/lib/catalog/db";
import { CatalogItemSchema } from "@/lib/catalog/types";

/** Optional store and product-id fields (audit AFF-2/AFF-4). No real retailer link exists yet; behaviour is unchanged until one is entered. */
const item = SEED_CATALOG.find((i) => i.id === "co-alarm")!;
const full = (extra: object) => CatalogItemSchema.parse({ ...item, reviewedAt: "2026-12-06", ...extra });

describe("retailer fields", () => {
  it("default behaviour is unchanged: no field set on any seed item, and the same search links", () => {
    expect(SEED_CATALOG.some((i) => i.provider || i.productId || i.affiliateUrl)).toBe(false);
    expect(buyUrl(item, "")).toBe("https://www.amazon.com/s?k=Kidde%20KN-COPP-3");
    expect(buyUrl(item, "t-20")).toBe("https://www.amazon.com/s?k=Kidde%20KN-COPP-3&tag=t-20");
  });
  it("an ASIN with no store link gives the Amazon product page (tagged when a tag is set), which is still an Amazon link", () => {
    const i = { ...item, productId: "B0ABCDEFGH" };
    expect(buyUrl(i, "")).toBe("https://www.amazon.com/dp/B0ABCDEFGH");
    expect(buyUrl(i, "t-20")).toBe("https://www.amazon.com/dp/B0ABCDEFGH?tag=t-20");
    expect(isAmazon(buyUrl(i, "t-20")!)).toBe(true);
    expect(emailSafeBuyUrl(i, "t-20")).toBe(false);
  });
  it("a product id that is not an ASIN, or one for another store, never becomes an Amazon link", () => {
    expect(buyUrl({ ...item, productId: "12345678" }, "")).toBe(buyUrl(item, ""));
    expect(buyUrl({ ...item, productId: "B0ABCDEFGH", provider: "Walmart" }, "")).toBe(buyUrl(item, ""));
  });
  it("the item's own affiliate URL still wins, and a non-Amazon one is email-safe by the same rule as before", () => {
    const i = { ...item, productId: "B0ABCDEFGH", provider: "Walmart", affiliateUrl: "https://www.example-store.com/x?aff=1" };
    expect(buyUrl(i, "t-20")).toBe("https://www.example-store.com/x?aff=1");
    expect(emailSafeBuyUrl(i, "t-20")).toBe(true);
    expect(emailSafeBuyUrl({ ...i, affiliateUrl: "https://www.amazon.com/dp/B0ABCDEFGH" }, "t-20")).toBe(false);
  });
  it("saves in the existing tags column (no migration) and reads back, without leaking into the item's real tags", () => {
    const i = full({ provider: "Walmart", productId: "B0ABCDEFGH", stage: "w2", tags: ["winter"] });
    const row = catIn(i);
    expect(row.tags).toEqual(expect.arrayContaining(["winter", "stage:w2", "provider:Walmart", "pid:B0ABCDEFGH"]));
    expect(Object.keys(row)).not.toContain("provider");
    const back = catOut(row);
    expect(back.provider).toBe("Walmart");
    expect(back.productId).toBe("B0ABCDEFGH");
    expect(back.tags).toEqual(["winter"]);
    expect(back.stage).toBe("w2");
    const plain = catOut(catIn(full({})));
    expect(plain.provider).toBeUndefined();
    expect(plain.productId).toBeUndefined();
  });
  it("rejects a store name or product id with unsafe characters", () => {
    expect(() => full({ provider: "<script>" })).toThrow();
    expect(() => full({ productId: "x&y=1" })).toThrow();
  });
});
