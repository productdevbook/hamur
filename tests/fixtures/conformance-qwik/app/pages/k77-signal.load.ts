import type { Load } from "hamur/app"
import { k77Mark } from "#server"

export const load = (async ({ query, signal }) => {
  if (!query.wait) return { aborted: false }
  await k77Mark("started")
  await new Promise<void>((done) => {
    const timer = setTimeout(done, 3000)
    signal.addEventListener("abort", () => (clearTimeout(timer), done()), { once: true })
    if (signal.aborted) done()
  })
  await k77Mark(signal.aborted ? "aborted" : "ran out")
  return { aborted: signal.aborted }
}) satisfies Load
