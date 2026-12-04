import { expect, test } from "bun:test"
import { prehydrate } from "../adapter/prehydrate.ts"
import type { AppContext } from "../app/app.ts"
import { cspHash } from "../shared/csp.ts"
import { placePrehydrate, placePrehydrateHtml, placePrehydrateStream, prehydratePlacer } from "./prehydrate.ts"

const tag = (id: string) => (id.startsWith("p") ? `<script>${id}</script>` : undefined)

function placed(chunks: string[]): string {
  const placer = prehydratePlacer(tag)
  return chunks.map((chunk) => placer.push(chunk)).join("") + placer.end()
}

test("a script goes right after the end tag of the element that carries its id, past nested, void, raw and commented markup", () => {
  const html = `<main><div class="a" data-hamur-p="p0" title="x>y"><div><br><img src="/a.png"/><script>"</div>"</script><!-- </div> --><p>t</p></div></div><p>after</p></main>`
  expect(placed([html])).toBe(
    `<main><div class="a" data-hamur-p="p0" title="x>y"><div><br><img src="/a.png"/><script>"</div>"</script><!-- </div> --><p>t</p></div></div><script>p0</script><p>after</p></main>`,
  )
})

test("nested and void tagged elements each get their script, and an id that was not recorded gets none", () => {
  expect(placed([`<section data-hamur-p="p0"><input data-hamur-p="p1"><b data-hamur-p="x9">b</b></section>`])).toBe(
    `<section data-hamur-p="p0"><input data-hamur-p="p1"><script>p1</script><b data-hamur-p="x9">b</b></section><script>p0</script>`,
  )
})

test("a stream cut anywhere places the scripts where the whole text does", () => {
  const html = `<p>a</p><!-- c --><div data-hamur-p="p0"><span>x</span><style>a>b{}</style></div><i data-hamur-p="p1"></i>tail`
  const whole = placed([html])
  expect(whole).toBe(
    `<p>a</p><!-- c --><div data-hamur-p="p0"><span>x</span><style>a>b{}</style></div><script>p0</script><i data-hamur-p="p1"></i><script>p1</script>tail`,
  )
  for (let at = 1; at < html.length; at++)
    expect(placed([html.slice(0, at), html.slice(at)]), `cut at ${at}`).toBe(whole)
})

test("a < or > inside an attribute value, before the mark or in its own tag, neither starts nor ends a tag, whole or cut anywhere", () => {
  const html = `<p title="a<b">x</p><i title="c>d"></i><div title="a<b" data-hamur-p="p0" alt='e>f'><span title="</div>">y</span></div><b title="data-hamur-p=&quot;p1&quot;">z</b><input title="<" data-hamur-p="p1">tail`
  const whole = placed([html])
  expect(whole).toBe(
    `<p title="a<b">x</p><i title="c>d"></i><div title="a<b" data-hamur-p="p0" alt='e>f'><span title="</div>">y</span></div><script>p0</script><b title="data-hamur-p=&quot;p1&quot;">z</b><input title="<" data-hamur-p="p1"><script>p1</script>tail`,
  )
  for (let at = 1; at < html.length; at++)
    expect(placed([html.slice(0, at), html.slice(at)]), `cut at ${at}`).toBe(whole)
  for (let at = 1; at < html.length - 1; at++)
    expect(placed([html.slice(0, at), html.slice(at, at + 1), html.slice(at + 1)]), `cut around ${at}`).toBe(whole)
})

test("raw text and comments before a mark are skipped whole, across chunks", () => {
  const html = `<script>if (a <b) x = "<div data-hamur-p=\\"p1\\">";</script><!-- <div data-hamur-p="p1"> --><textarea><b></textarea><div data-hamur-p="p0"></div>`
  const whole = placed([html])
  expect(whole).toBe(`${html}<script>p0</script>`)
  for (let at = 1; at < html.length; at++)
    expect(placed([html.slice(0, at), html.slice(at)]), `cut at ${at}`).toBe(whole)
})

test("placePrehydrateHtml places the scripts a deferred part recorded, with the nonce", () => {
  const app = { event: {} } as unknown as AppContext
  expect(placePrehydrateHtml(`<p>x</p>`, app, "n")).toBe(`<p>x</p>`)
  const id = prehydrate(app, (el) => el.remove())
  const html = placePrehydrateHtml(`<p data-hamur-p="${id}">x</p>`, app, "n")
  expect(html).toStartWith(`<p data-hamur-p="p0">x</p><script nonce="n">(function(e){`)
  expect(html).toEndWith(`(document.querySelector("[data-hamur-p=p0]"))</script>`)
})

test("the stream passes bytes as they are until a script is recorded, keeping a character cut between chunks whole", async () => {
  let asked = 0
  const recorded = () => ++asked > 1
  const text = `<p>ğü</p><div data-hamur-p="p0">ş</div>`
  const bytes = new TextEncoder().encode(text)
  const cut = new TextEncoder().encode("<p>ğ").length + 1
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.subarray(0, cut))
      controller.enqueue(bytes.subarray(cut))
      controller.close()
    },
  })
  const out = await new Response(placePrehydrateStream(body, recorded, tag)).text()
  expect(out).toBe(`<p>ğü</p><div data-hamur-p="p0">ş</div><script>p0</script>`)
  expect(asked).toBe(2)
})

test("placePrehydrate writes the recorded script with the nonce, escapes </script in the source and adds its hash on a hash document", async () => {
  const app = { event: {} } as unknown as AppContext
  const id = prehydrate(app, (el) => void (el.textContent = "</script>"))
  expect(id).toBe("p0")
  const body = `<div data-hamur-p="p0">x</div>`
  const nonced = (await placePrehydrate({ body }, app, "Tk9OQ0Utbm9uY2Utbm9uY2UtMTI=", undefined)).body as string
  const [, script] = nonced.match(
    /^<div data-hamur-p="p0">x<\/div><script nonce="Tk9OQ0Utbm9uY2Utbm9uY2UtMTI=">([\s\S]*)<\/script>$/,
  )!
  expect(script).not.toContain("</script")
  expect(script).toContain("<\\/script>")
  expect(script).toStartWith(`(function(e){e.removeAttribute("data-hamur-p");document.currentScript.remove();(`)
  expect(script).toEndWith(`)(e)})(document.querySelector("[data-hamur-p=p0]"))`)

  const hashes: string[] = []
  const hashed = (await placePrehydrate({ body }, app, undefined, hashes)).body as string
  expect(hashed).not.toContain("nonce")
  expect(hashes).toEqual([await cspHash(script!)])
})

test("in the browser prehydrate records nothing and returns undefined", async () => {
  const app = {} as AppContext
  expect(prehydrate(app, () => {})).toBeUndefined()
  const body = `<div>x</div>`
  expect(await placePrehydrate({ body }, app, undefined, undefined)).toEqual({ body })
})
