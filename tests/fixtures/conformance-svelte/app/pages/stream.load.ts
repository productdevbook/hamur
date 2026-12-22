import type { Load } from "hamur/app"

const released = new Set<string>()

async function childOf(hold: string): Promise<string> {
  const end = Date.now() + 10_000
  while (!released.has(hold)) {
    if (Date.now() > end) return "K67 child never released"
    await new Promise<void>((done) => setTimeout(done, 10))
  }
  return "K67 child ready"
}

export const load = (({ query }) => {
  if (query.release) {
    released.add(String(query.release))
    return { child: Promise.resolve("K67 released") }
  }
  if (query.hold) return { child: childOf(String(query.hold)) }
  return { child: new Promise<string>((resolve) => setTimeout(() => resolve("K67 child ready"), 500)) }
}) satisfies Load
