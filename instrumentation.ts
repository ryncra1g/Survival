/**
 * Next.js calls this for every unhandled server error (a page, a route handler, a server action). In production, with
 * OWNER_ALERT_EMAIL set, the owner gets an email: route, time and error, no personal data (lib/server/errorAlert.ts).
 */
export async function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routerKind?: string; routePath?: string; routeType?: string; renderSource?: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { alertOwner } = await import("./lib/server/errorAlert");
  await alertOwner(err, { path: request.path.split("?")[0], method: request.method }, context);
}
