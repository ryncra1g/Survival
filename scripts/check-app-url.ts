/** /release-check step 0b: `APP_URL=<production address> npx tsx scripts/check-app-url.ts` exits 1 unless it is https://. */
import { checkAppUrl } from "../lib/releaseChecks";

const problem = checkAppUrl(process.env.APP_URL);
if (problem) {
  console.error(`FAIL: ${problem}`);
  process.exit(1);
}
console.log("PASS: production APP_URL is https");
