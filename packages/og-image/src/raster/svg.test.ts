import { expect, test } from "bun:test"
import { svgImage, toXhtml } from "./svg.ts"

test("HTML becomes XML: void elements closed, HTML entities as numbers, a bare ampersand escaped", () => {
  expect(toXhtml('<p>A&nbsp;&amp; B & C<br><img src="/a.png" alt="x > y"></p><hr/>')).toBe(
    '<p>A&#160;&amp; B &amp; C<br/><img src="/a.png" alt="x > y"/></p><hr/>',
  )
  expect(toXhtml("&lt;&#39;&#x27;&eacute;")).toBe("&lt;&#39;&#x27;&amp;eacute;")
})

test("the SVG is the wrapper document as XHTML in a foreignObject of the image's size", () => {
  const svg = new TextDecoder().decode(
    svgImage(
      { html: "<h1>A &amp; B</h1><br>", width: 800, height: 400, baseURL: "/docs/", page: "/a", template: "Post" },
      "https://example.com",
    ),
  )
  expect(svg).toStartWith(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400"><foreignObject x="0" y="0" width="800" height="400"><html xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"/>',
  )
  expect(svg).not.toContain("<!doctype")
  expect(svg).toContain("img-src data: https://example.com;")
  expect(svg).toContain("html,body{margin:0;width:800px;height:400px;overflow:hidden}")
  expect(svg).toEndWith("<body><h1>A &amp; B</h1><br/></body></html></foreignObject></svg>")
})
