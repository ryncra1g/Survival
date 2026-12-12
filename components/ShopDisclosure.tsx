import Link from "next/link";
import { AFFILIATE_DISCLOSURE, AMAZON_STATEMENT } from "@/lib/affiliate";

/** The statement shown next to every group of Buy buttons (the same wording as the sitewide line). */
export function ShopDisclosure() {
  return (
    <p className="text-sm">
      <strong>Affiliate links:</strong> {AFFILIATE_DISCLOSURE} {AMAZON_STATEMENT}{" "}
      <Link href="/sources#affiliate" className="underline">Details</Link>
    </p>
  );
}
