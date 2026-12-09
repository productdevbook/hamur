import { expect, test } from "bun:test"
import {
  COMPONENT_REFUSAL,
  caughtBefore,
  isScriptFree,
  pageRefusal,
  recordCaught,
  renderScriptFree,
} from "./script-free.ts"

test("a render whose boundaries catch nothing renders once, without its scripts", async () => {
  const ctx = {}
  let passes = 0
  const html = await renderScriptFree(
    ctx,
    async () => {
      passes++
      expect(isScriptFree(ctx)).toBe(true)
      return '<hamur-app><p q-e:click="a.js#s_a">x</p><script type="qwik/state">[]</script><script>q()</script></hamur-app>'
    },
    pageRefusal("/static"),
  )
  expect(passes).toBe(1)
  expect(html).toBe('<hamur-app><p q-e:click="a.js#s_a">x</p></hamur-app>')
  expect(isScriptFree(ctx)).toBe(false)
})

test("each boundary a pass records renders its fallback in place in the next pass, until a pass records nothing new", async () => {
  const ctx = {}
  const seen: Array<Record<string, unknown>> = []
  const html = await renderScriptFree(
    ctx,
    async () => {
      const shown = { "0": caughtBefore(ctx, "0"), "2.0.1": caughtBefore(ctx, "2.0.1") }
      seen.push(shown)
      if (!shown["0"]) recordCaught(ctx, "0", "level failed")
      else if (!shown["2.0.1"]) recordCaught(ctx, "2.0.1", "inner failed")
      return `<p>${shown["0"] ? "level fallback" : "level"} ${shown["2.0.1"] ? "inner fallback" : "inner"}</p>`
    },
    pageRefusal("/static"),
  )
  expect(seen).toEqual([
    { "0": undefined, "2.0.1": undefined },
    { "0": { error: "level failed" }, "2.0.1": undefined },
    { "0": { error: "level failed" }, "2.0.1": { error: "inner failed" } },
  ])
  expect(html).toBe("<p>level fallback inner fallback</p>")
})

test("Qwik's swap form left in the HTML is refused, for a page and for a component rendered alone", async () => {
  const caught =
    '<div q:cc="1" style="display:contents"></div><div q:cf="1" style="display:none"><p>x</p></div><script type="text/javascript">qErr(1)</script>'
  await expect(renderScriptFree({}, async () => caught, pageRefusal("/static"))).rejects.toThrow(
    "HAMUR_E4711 Qwik's Catch or Pending on the script-free page /static needs its inline script, which the page does not send; use ErrorBoundary or Await of @hamur/adapter-qwik",
  )
  const pending = '<div q:rp="2"><template q:r="2"></template></div><template q:r="2"><p>value</p></template>'
  await expect(renderScriptFree({}, async () => pending, COMPONENT_REFUSAL)).rejects.toThrow(
    "HAMUR_E4711 Qwik's Catch or Pending in a component rendered alone needs its inline script, which such output does not send; use ErrorBoundary or Await of @hamur/adapter-qwik",
  )
})

test("recordCaught and caughtBefore do nothing outside a script-free render", () => {
  const ctx = {}
  recordCaught(ctx, "0", new Error("x"))
  expect(caughtBefore(ctx, "0")).toBeUndefined()
})
