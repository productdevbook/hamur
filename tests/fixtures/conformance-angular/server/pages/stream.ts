import { defineHandler, std } from "hamur/server"

const released = new Set<string>()

async function childOf(hold: string): Promise<string> {
  const end = Date.now() + 10_000
  while (!released.has(hold)) {
    if (Date.now() > end) return "K67 child never released"
    await new Promise<void>((done) => setTimeout(done, 10))
  }
  return "K67 child ready"
}

export const loadStreamChild = defineHandler({
  method: "GET",
  input: std.object({ hold: std.optional(std.string()), release: std.optional(std.string()) }),
  async handler({ hold, release }) {
    if (release) {
      released.add(release)
      return "K67 released"
    }
    if (hold) return childOf(hold)
    await new Promise<void>((done) => setTimeout(done, 500))
    return "K67 child ready"
  },
})
