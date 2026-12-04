import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../utils/app.ts"

const LIBRARIES = ["react", "preact", "vue", "svelte", "solid", "html"] as const
const asDocument = { headers: { accept: "text/html" } }

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

/** The markup the libraries add for their own hydration (comments, Solid's `_hk`) is not what the fixtures compare. */
const plain = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/ _hk=[^\s>]+/g, "")
const element = (html: string, name: string) =>
  new RegExp(`<hamur-server-island([^>]*\\bname="${name}"[^>]*)>\\s*([\\s\\S]*?)\\s*</hamur-server-island>`).exec(
    plain(html),
  )

for (const library of LIBRARIES) {
  describe(`server islands · ${library}`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await buildFixture(`server-islands-${library}`)
    }, 120_000)
    afterAll(() => app?.close())

    test("K115 · the page holds the fallback inside hamur-server-island, with no sealed props when there are none", async () => {
      const found = element(await app.html("/"), "User")
      expect(found).not.toBeNull()
      expect(found![1]).toMatch(/\buid="s0"/)
      expect(found![1]).not.toMatch(/\bp="/)
      expect(found![2]).toBe('<p id="user-fallback">Loading the user</p>')
      expect(plain(await app.html("/"))).not.toContain("Signed in as Ada")
    })

    test("K115 · props are sealed: p is in the element, the props are not", async () => {
      const html = await app.html("/greeting")
      const found = element(html, "Greeting")
      expect(found).not.toBeNull()
      expect(found![1]).toMatch(/\bp="[A-Za-z0-9_.-]+"/)
      expect(found![2]).toBe('<p id="greeting-fallback">Loading the greeting</p>')
      expect(html).not.toContain("Grace")
    })

    test("K115 · the endpoint answers the island's HTML, for the sealed props of the page", async () => {
      const user = await (await app.fetch("/_hamur/islands/User")).json()
      expect(plain(user.html)).toContain('<p id="user">Signed in as Ada</p>')
      const p = /\bp="([^"]+)"/.exec(element(await app.html("/greeting"), "Greeting")![1]!)![1]!
      const greeting = await app.fetch(`/_hamur/islands/Greeting?p=${encodeURIComponent(p)}`)
      expect(greeting.status).toBe(200)
      expect(plain((await greeting.json()).html)).toContain('<p id="greeting">Hello Grace</p>')
      const tampered = await app.fetch(
        `/_hamur/islands/Greeting?p=${encodeURIComponent(`${p.slice(0, -1)}${p.endsWith("A") ? "B" : "A"}`)}`,
      )
      expect(tampered.status).toBe(400)
    })

    test("K115 · an island page holds a server island and ships the runtime that swaps it", async () => {
      const html = await app.html("/lone")
      expect(element(html, "User")![2]).toBe('<p id="user-fallback">Loading the user</p>')
      expect(html).toMatch(/<script type="module" src="[^"]+"/)
    })

    test("K115 · a name the build has not answers 404", async () => {
      expect((await app.fetch("/_hamur/islands/Nope", asDocument)).status).toBe(404)
    })
  })
}
