import serveWorker, { type CloudflareEntryOptions, type WorkersHandler } from "./cloudflare.ts"

/** The cloudflare-pages preset entry: the Workers module of the cloudflare preset with `fetch` only, since Pages has no cron triggers and no queue consumer. */
export default function serve(
  handler: WorkersHandler,
  options: CloudflareEntryOptions = {},
): Pick<ReturnType<typeof serveWorker>, "fetch"> {
  const { fetch } = serveWorker(handler, options)
  return { fetch }
}
