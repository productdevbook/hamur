import { expect, test } from "bun:test"
import type { SvgNode, SvgValue } from "../adapter/types.ts"
import { parseSvg } from "./svg.ts"

const parse = (text: string) => parseSvg(text, "/app/logo.svg", "app/logo.svg")
type SvgElementNode = Exclude<SvgNode, SvgValue>
const isElement = (node: SvgNode): node is SvgElementNode => typeof node !== "string" && !Array.isArray(node)
const tags = (nodes: SvgNode[]): string[] =>
  nodes.flatMap((node) => (isElement(node) ? [node.tag, ...tags(node.children)] : []))

test("the root's attributes keep viewBox and xmlns; the prolog, doctype, comments and whitespace between elements go", () => {
  const svg = parse(
    `<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x" [ <!ENTITY e "x"> ]>\n<!-- made by hand -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24">\n  <path d="M0 0h24"/>\n</svg>`,
  )
  expect(svg.attrs).toEqual({ xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 24 24", width: "24" })
  expect(svg.children).toEqual([{ tag: "path", attrs: { d: "M0 0h24" }, children: [] }])
  expect(svg.file).toBe("/app/logo.svg")
})

test("<script>, <foreignObject> and <style> are dropped with what they hold, in any case, and so is an element outside SVG 2", () => {
  const svg = parse(
    `<svg><script>alert(1)</script><SCRIPT>alert(2)</SCRIPT><foreignObject><div><script>alert(3)</script></div></foreignObject><iframe src="x"/><style>@import url(https://example.com/a.css); body{display:none}</style><g><style><![CDATA[a{}]]></style><rect/></g></svg>`,
  )
  expect(tags(svg.children)).toEqual(["g", "rect"])
})

test("every on* attribute and every class is dropped, whatever its case", () => {
  const svg = parse(
    `<svg onload="alert(1)" ONCLICK="alert(2)" class="a"><rect onmouseover="alert(3)" class="b" offset="1" opacity="0.5"/></svg>`,
  )
  expect(svg.attrs).toEqual({})
  expect(svg.children).toEqual([{ tag: "rect", attrs: { offset: "1", opacity: "0.5" }, children: [] }])
})

test("href and xlink:href keep #… everywhere, http: and https: only on <a> and a PNG, JPEG, GIF or WebP data: URL only on <image>; javascript: goes even with spaces, tabs or entities in it", () => {
  const svg = parse(
    `<svg><a href="javascript:alert(1)"/><a xlink:href=" java&#x09;script:alert(2)"/><a HREF="JavaScript:alert(3)"/><a href="data:text/html,x"/><a href="/relative"/>` +
      `<a href="https://example.com"/><a href="http://example.com"/><image href="data:image/png;base64,AA"/><image href="data:image/svg+xml,x"/><image href="https://example.com/a.png"/>` +
      `<feImage href="https://example.com/a.png"/><use href="https://example.com/a.svg#x"/><use href="data:image/png;base64,AA"/><use href="#a"/><rect id="a"/></svg>`,
  )
  expect(svg.children.map((node) => (isElement(node) ? node.attrs : node))).toEqual([
    {},
    {},
    {},
    {},
    {},
    { href: "https://example.com" },
    { href: "http://example.com" },
    { href: "data:image/png;base64,AA" },
    {},
    {},
    {},
    {},
    {},
    { href: ["#", { id: "a" }] },
    { id: [{ id: "a" }] },
  ])
})

test("a repeated attribute keeps its first copy, as a browser does, so the checked value is the one rendered", () => {
  const svg = parse(
    `<svg><a href="#x" href="javascript:alert(1)"><rect id="x"/></a><rect fill="red" fill="url(https://example.com/a.svg)"/><set attributeName="fill" attributeName="href" to="red"/></svg>`,
  )
  expect(svg.children).toEqual([
    {
      tag: "a",
      attrs: { href: ["#", { id: "x" }] },
      children: [{ tag: "rect", attrs: { id: [{ id: "x" }] }, children: [] }],
    },
    { tag: "rect", attrs: { fill: "red" }, children: [] },
    { tag: "set", attrs: { attributeName: "fill", to: "red" }, children: [] },
  ])
})

test("an animation of anything but a visual attribute is dropped; animateMotion needs none and loses its attributeName", () => {
  const svg = parse(
    `<svg><a><set attributeName="href" to="javascript:alert(1)"/><animate attributeName=" xlink:href " values="javascript:alert(2)"/><animate attributeName="onclick" to="alert(3)"/>` +
      `<set attributeName="id" to="x"/><set attributeName="class" to="x"/><set attributeName="style" to="x"/><set attributeName="attributeName" to="href"/><animate to="1"/>` +
      `<animate attributeName="opacity" to="1"/><animateMotion attributeName="href" path="M0 0h1"/></a></svg>`,
  )
  expect(svg.children).toEqual([
    {
      tag: "a",
      attrs: {},
      children: [
        { tag: "animate", attrs: { attributeName: "opacity", to: "1" }, children: [] },
        { tag: "animateMotion", attrs: { path: "M0 0h1" }, children: [] },
      ],
    },
  ])
})

test("an animation's from, to, by and values take the value check of the attribute it changes", () => {
  const svg = parse(
    `<svg><g><rect id="g"/><animate attributeName="fill" values="red;url(https://example.com/a.svg)" from="url(#g)" by="u&#92;72l(x)"/><set attributeName="transform" to="rotate(45)"/><set attributeName="fill" to="rotate(45)"/></g></svg>`,
  )
  expect((svg.children[0] as SvgElementNode).children.slice(1)).toEqual([
    { tag: "animate", attrs: { attributeName: "fill", from: ["url(#", { id: "g" }, ")"] }, children: [] },
    { tag: "set", attrs: { attributeName: "transform", to: "rotate(45)" }, children: [] },
    { tag: "set", attrs: { attributeName: "fill" }, children: [] },
  ])
})

test("a prefixed attribute is dropped unless it is xlink:, xml: or xmlns:xlink", () => {
  const svg = parse(
    `<svg xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="x" inkscape:version="1" xml:space="preserve"><sodipodi:namedview/></svg>`,
  )
  expect(svg.attrs).toEqual({ "xmlns:xlink": "http://www.w3.org/1999/xlink", "xml:space": "preserve" })
  expect(svg.children).toEqual([])
})

test("each id defined in the file and each reference to it become { id } parts; a reference to an id the file lacks, or that went with a dropped element, is dropped", () => {
  const svg = parse(
    `<svg aria-labelledby="t other"><title id="t">Logo</title><defs><linearGradient id="g"/><path id="p"/></defs>` +
      `<use href="#p" xlink:href="#p" fill="url(#g)" stroke="url('#g')" style="fill: url( &quot;#g&quot; ); stroke: url(#missing)"/><use href="#missing"/><script id="s"/><use href="#s" fill="url(#s)" aria-describedby="s missing"/></svg>`,
  )
  expect(svg.attrs).toEqual({ "aria-labelledby": [{ id: "t" }] })
  const [title, defs, use, other, dropped] = svg.children as SvgElementNode[]
  expect(title).toEqual({ tag: "title", attrs: { id: [{ id: "t" }] }, children: ["Logo"] })
  expect(defs!.children).toEqual([
    { tag: "linearGradient", attrs: { id: [{ id: "g" }] }, children: [] },
    { tag: "path", attrs: { id: [{ id: "p" }] }, children: [] },
  ])
  expect(use!.attrs).toEqual({
    href: ["#", { id: "p" }],
    "xlink:href": ["#", { id: "p" }],
    fill: ["url(#", { id: "g" }, ")"],
    stroke: ["url(#", { id: "g" }, ")"],
  })
  expect(use!.style).toEqual([{ name: "fill", value: ["url(#", { id: "g" }, ")"] }])
  expect(other).toEqual({ tag: "use", attrs: {}, children: [] })
  expect(dropped).toEqual({ tag: "use", attrs: {}, children: [] })
})

test("text is decoded; whitespace is kept inside <text>, <title> and <desc>; CDATA is text", () => {
  const svg = parse(`<svg><text> a &lt; b &amp; &#x263A; </text><desc><![CDATA[x < y]]></desc>\n  <g>  </g></svg>`)
  expect(svg.children).toEqual([
    { tag: "text", attrs: {}, children: [" a < b & \u263a "] },
    { tag: "desc", attrs: {}, children: ["x < y"] },
    { tag: "g", attrs: {}, children: [] },
  ])
})

test("only SVG 2's attributes are kept, case-sensitively: a DOM property, a framework prop or directive never reaches an adapter", () => {
  const names = [
    "innerHTML",
    "textContent",
    "dangerouslySetInnerHTML",
    "ref",
    "children",
    "key",
    "class:active",
    "on:click",
    "bind:this",
    "Href",
    "viewbox",
    "srcdoc",
  ]
  const hostile = names.map((name) => `${name}="x"`).join(" ")
  const svg = parse(`<svg viewBox="0 0 1 1" ${hostile}><rect aria-label="r" stroke-width="2" ${hostile}/></svg>`)
  expect(svg.attrs).toEqual({ viewBox: "0 0 1 1" })
  expect(svg.children).toEqual([{ tag: "rect", attrs: { "aria-label": "r", "stroke-width": "2" }, children: [] }])
})

test("a presentation attribute keeps a plain value: url(#…), a colour function and, on a transform, the transform functions; no other function, escape, < or &", () => {
  const svg = parse(
    `<svg><rect id="g" fill="url(#g)" stroke="url(https://example.com/a.svg#p)" mask="url('data:image/png;base64,AA')" clip-path="u\\72l(x)" marker-start="u&#92;72l(https://example.com)" ` +
      `filter="image-set('x.png' 1x)" cursor="url(x.cur), auto" color="rgb(1 2 3)" stop-color="rgb(var(--x))" opacity="&amp;" font-family="a &lt; b" transform="translate(1 2)" fill-opacity="translate(1)"/></svg>`,
  )
  expect(svg.children).toEqual([
    {
      tag: "rect",
      attrs: { id: [{ id: "g" }], fill: ["url(#", { id: "g" }, ")"], color: "rgb(1 2 3)", transform: "translate(1 2)" },
      children: [],
    },
  ])
})

test("a style attribute becomes a list of the presentation properties whose value passes the same check and holds no ;, without !important", () => {
  const svg = parse(
    `<svg><rect id="g" style="FILL: url(#g) !important ; background: url(data:image/png;base64,AA); position: fixed; inset: 0; stroke: url(https://example.com); stroke-width: 2; ` +
      `font-family: 'a;b', serif; fill-opacity: calc(1); --x: 1; mask: url(data:image/png;base64,AA); transform: rotate(1deg)"/><rect style="a{b:c}"/><rect style="fill: red; color: \\72gb(0,0,0)"/><rect style="fill: red &amp; blue"/></svg>`,
  )
  expect(svg.children).toEqual([
    {
      tag: "rect",
      attrs: { id: [{ id: "g" }] },
      style: [
        { name: "fill", value: ["url(#", { id: "g" }, ")"] },
        { name: "stroke-width", value: "2" },
        { name: "transform", value: "rotate(1deg)" },
      ],
      children: [],
    },
    { tag: "rect", attrs: {}, children: [] },
    { tag: "rect", attrs: {}, children: [] },
    { tag: "rect", attrs: {}, children: [] },
  ])
})

test("the root loses its style, transform, overflow, filter, mask and clip-path, which could lay the file over the page", () => {
  const svg = parse(
    `<svg viewBox="0 0 1 1" style="position:fixed;fill:red" transform="scale(100)" overflow="visible" filter="url(#f)" mask="url(#f)" clip-path="url(#f)" fill="red">` +
      `<filter id="f" x="-100000%" width="200000%"><feFlood flood-color="red"/></filter><g transform="scale(2)" overflow="visible" filter="url(#f)"/></svg>`,
  )
  expect(svg.attrs).toEqual({ viewBox: "0 0 1 1", fill: "red" })
  expect(svg.children[1]).toEqual({
    tag: "g",
    attrs: { transform: "scale(2)", overflow: "visible", filter: ["url(#", { id: "f" }, ")"] },
    children: [],
  })
})

test("an animation cannot give the root back what it lost or change its size: as its child, or through href to its id", () => {
  const animations = ["overflow", "transform", "filter", "mask", "clip-path", "width", "height", "transform-origin"]
    .map((name) => `<set attributeName="${name}" to="visible"/>`)
    .join("")
  const svg = parse(
    `<svg id="root" viewBox="0 0 1 1">${animations}<animateTransform attributeName="transform" type="scale" to="500"/><animateMotion path="M0 0h1"/><set attributeName="opacity" to="0.5"/>` +
      `<g><set href="#root" attributeName="overflow" to="visible"/><set xlink:href=" #ro&#x09;ot" attributeName="width" to="9999"/><set attributeName="width" to="2"/></g></svg>`,
  )
  expect(svg.children).toEqual([
    { tag: "set", attrs: { attributeName: "opacity", to: "0.5" }, children: [] },
    { tag: "g", attrs: {}, children: [{ tag: "set", attrs: { attributeName: "width", to: "2" }, children: [] }] },
  ])
})

test("a url() is url(#id) of an id the file defines, written back unquoted; a quoted one cannot close itself early", () => {
  const svg = parse(
    `<svg><rect id="a"/><rect fill="url('#a) url(http://evil/x)')" stroke="url(&quot;#a&quot;)" style="fill:url('#a);position:fixed;inset:0;x:(')"/>` +
      `<rect style="stroke:url('#a'); fill:url(#a.b)"/><rect id="a) url(http://evil/x"/></svg>`,
  )
  expect(svg.children).toEqual([
    { tag: "rect", attrs: { id: [{ id: "a" }] }, children: [] },
    { tag: "rect", attrs: { stroke: ["url(#", { id: "a" }, ")"] }, children: [] },
    { tag: "rect", attrs: {}, style: [{ name: "stroke", value: ["url(#", { id: "a" }, ")"] }], children: [] },
    { tag: "rect", attrs: {}, children: [] },
  ])
})

test("a style value holding ; in brackets or a string is dropped, so no splitter can read declarations into it", () => {
  const svg = parse(
    `<svg><rect style="fill:[a;position:fixed;pointer-events:all;x:]; stroke: red"/><rect style="font-family:'a;position:fixed'"/></svg>`,
  )
  expect(svg.children).toEqual([
    { tag: "rect", attrs: {}, style: [{ name: "stroke", value: "red" }], children: [] },
    { tag: "rect", attrs: {}, children: [] },
  ])
})

test("a string with a control character in it, which CSS ends at \\r or \\f, drops the value", () => {
  const svg = parse(
    `<svg><text font-family="'a&#13;);filter:url(http://evil/x);y:'" style="font-family:'a&#12;);filter:url(http://evil/x);y:'; fill: red">x</text></svg>`,
  )
  expect(svg.children).toEqual([{ tag: "text", attrs: {}, children: ["x"] }])
})

test("elements nested deeper than 256 fail the build with the line, not a stack overflow", () => {
  expect(() => parse(`<svg>${"<g>\n".repeat(300)}</svg>`)).toThrow("app/logo.svg: nested too deep on line 256")
  expect(parse(`<svg>${"<g>".repeat(200)}${"</g>".repeat(200)}</svg>`).children).toHaveLength(1)
})

test("an href is read as the URL parser reads it: a local one with spaces or controls around it still needs a defined id and gets the prefix", () => {
  const svg = parse(
    `<svg id="a"><path id="p"/><g><use href=" #host"/><use xlink:href="&#9;#host"/><set href="&#10;#host" attributeName="fill" to="red"/><animateMotion path="M0 0h1"><mpath href=" #host "/></animateMotion>` +
      `<use href=" #p "/><set href="&#9;#a" attributeName="width" to="9999"/><set href="#svg0-a" attributeName="fill" to="red"/></g></svg>`,
  )
  expect((svg.children[1] as SvgElementNode).children).toEqual([
    { tag: "use", attrs: {}, children: [] },
    { tag: "use", attrs: {}, children: [] },
    { tag: "set", attrs: { attributeName: "fill", to: "red" }, children: [] },
    { tag: "animateMotion", attrs: { path: "M0 0h1" }, children: [{ tag: "mpath", attrs: {}, children: [] }] },
    { tag: "use", attrs: { href: ["#", { id: "p" }] }, children: [] },
    { tag: "set", attrs: { attributeName: "fill", to: "red" }, children: [] },
  ])
})

test("begin and end keep offsets, indefinite, wallclock() and bare events of the animation's own element; an id.event or syncbase, even of the file's own id, or accessKey() drops the whole list", () => {
  const svg = parse(
    `<svg><rect id="r"/><g><set id="s" attributeName="fill" to="red" begin="0s; 1.5s; -02:30; indefinite; wallclock(2026-01-01T00:00:00Z); click+1s; mouseover - 500ms" end="click"/>` +
      `<set attributeName="fill" to="red" begin="r.click"/><set attributeName="fill" to="red" begin="0s; s.end"/><set attributeName="fill" to="red" begin="hostButton.click"/>` +
      `<set attributeName="fill" to="red" end="accessKey(a)"/></g></svg>`,
  )
  expect((svg.children[1] as SvgElementNode).children).toEqual([
    {
      tag: "set",
      attrs: {
        id: [{ id: "s" }],
        attributeName: "fill",
        to: "red",
        begin: "0s;1.5s;-02:30;indefinite;wallclock(2026-01-01T00:00:00Z);click+1s;mouseover - 500ms",
        end: "click",
      },
      children: [],
    },
    { tag: "set", attrs: { attributeName: "fill", to: "red" }, children: [] },
    { tag: "set", attrs: { attributeName: "fill", to: "red" }, children: [] },
    { tag: "set", attrs: { attributeName: "fill", to: "red" }, children: [] },
    { tag: "set", attrs: { attributeName: "fill", to: "red" }, children: [] },
  ])
})

test("every ARIA id-reference attribute keeps only the file's own ids, prefixed", () => {
  const names = [
    "aria-activedescendant",
    "aria-controls",
    "aria-describedby",
    "aria-details",
    "aria-errormessage",
    "aria-flowto",
    "aria-labelledby",
    "aria-owns",
  ]
  const svg = parse(
    `<svg><g id="a"/><g ${names.map((name) => `${name}="hostNav a"`).join(" ")}/><g aria-owns="hostNav" aria-label="hostNav"/></svg>`,
  )
  expect(svg.children[1]).toEqual({
    tag: "g",
    attrs: Object.fromEntries(names.map((name) => [name, [{ id: "a" }]])),
    children: [],
  })
  expect(svg.children[2]).toEqual({ tag: "g", attrs: { "aria-label": "hostNav" }, children: [] })
})

test("decorative unless the file has its own aria-hidden, aria-label, aria-labelledby or <title>", () => {
  expect(parse(`<svg><rect/></svg>`).decorative).toBe(true)
  expect(parse(`<svg role="img"><rect/></svg>`).decorative).toBe(true)
  expect(parse(`<svg aria-hidden="false"/>`).decorative).toBe(false)
  expect(parse(`<svg aria-label="Logo"/>`).decorative).toBe(false)
  expect(parse(`<svg role="img" aria-labelledby="t"><title id="t">Logo</title></svg>`).decorative).toBe(false)
  expect(parse(`<svg><title>Logo</title></svg>`).decorative).toBe(false)
})

test("a file whose first element is not <svg> fails with its path", () => {
  expect(() => parse(`<?xml version="1.0"?><html><svg/></html>`)).toThrow(
    "app/logo.svg: HAMUR_E1458 not an SVG file (no <svg> element)",
  )
  expect(() => parse(`just text`)).toThrow("app/logo.svg: HAMUR_E1458 not an SVG file (no <svg> element)")
})

test("an unterminated tag or comment fails with its line", () => {
  expect(() => parse(`<svg>\n<path d="M0 0"`)).toThrow("app/logo.svg: unterminated <path> tag on line 2")
  expect(() => parse(`<svg>\n\n<!-- open`)).toThrow("app/logo.svg: unterminated comment on line 3")
})
