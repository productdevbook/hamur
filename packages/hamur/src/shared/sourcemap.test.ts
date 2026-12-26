import { expect, test } from "bun:test"
import {
  composeMappings,
  createSourceMapper,
  hasInlineMap,
  ignoreListOf,
  mergeMappings,
  throughInlineMap,
  throughInlineMaps,
  withIgnoreList,
} from "./sourcemap.ts"

test("maps generated positions of a Bun.build output back to the source", async () => {
  const dir = `${import.meta.dir}/__sourcemap_fixture__`
  const source = `export function a() {\n  return 1;\n}\n\nexport function boom() {\n  throw new Error("x");\n}\n`
  const result = await Bun.build({
    entrypoints: [`${dir}/entry.ts`],
    sourcemap: "external",
    target: "browser",
    minify: true,
    files: { [`${dir}/entry.ts`]: source },
  })
  const js = await result.outputs.find((output) => output.kind === "entry-point")!.text()
  const map = JSON.parse(await result.outputs.find((output) => output.kind === "sourcemap")!.text())
  const lines = js.split("\n")
  const lineIndex = lines.findIndex((line) => line.includes("throw"))
  const column = lines[lineIndex]!.indexOf("throw") + 1
  const position = createSourceMapper(map)(lineIndex + 1, column)
  expect(position?.line).toBe(6)
  expect(position?.column).toBe(3)
  expect(position?.source).toContain("entry.ts")
  expect(position?.content).toBe(source)
})

test("decodes negative deltas and several sources", () => {
  const map = { sources: ["a.ts", "b.ts"], mappings: "AAAA,EAAE;ACCC,KDAK", sourcesContent: ["A", null] }
  const at = createSourceMapper(map)
  expect(at(1, 1)).toEqual({ source: "a.ts", line: 1, column: 1, content: "A" })
  expect(at(1, 3)).toEqual({ source: "a.ts", line: 1, column: 3, content: "A" })
  expect(at(2, 1)).toEqual({ source: "b.ts", line: 2, column: 4 })
  expect(at(2, 6)).toEqual({ source: "a.ts", line: 2, column: 9, content: "A" })
  expect(at(3, 1)).toBeUndefined()
})

test("mergeMappings joins pieces over one source and shifts each by its generated line and source offset", () => {
  const mappings = mergeMappings([
    { map: { mappings: "AAAA,IAAI;AACJ" }, line: 0 },
    { map: { mappings: "AAAA;AACE" }, line: 3, sourceLine: 10, sourceColumn: 4 },
  ])
  const at = createSourceMapper({ sources: ["a.vue"], mappings })
  expect(at(1, 1)).toMatchObject({ line: 1, column: 1 })
  expect(at(1, 5)).toMatchObject({ line: 1, column: 5 })
  expect(at(2, 1)).toMatchObject({ line: 2, column: 1 })
  expect(at(3, 1)).toBeUndefined()
  expect(at(4, 1)).toMatchObject({ line: 11, column: 5 })
  expect(at(5, 1)).toMatchObject({ line: 12, column: 3 })
})

test.each([
  ["the outer map", "AAAA,K", "AAAA", "AAAA,K"],
  ["the inner map", "AAAA,KAAK", "AAAA,K", "AAAA,K"],
  ["the outer map, before mapped code", "AAAA,K,KAAU", "AAAA", "AAAA,K,KAAA"],
  ["the outer map, at the start of a line", "K,KAAA", "AAAA", "UAAA"],
  ["neither map, on a line the inner map lacks", "AAAA,KACA", "AAAA", "AAAA,K"],
])("composeMappings keeps code without a source in %s apart from the code before it", (_, outer, inner, composed) => {
  expect(composeMappings(outer, inner)).toBe(composed)
  expect(composeMappings(outer, [inner])).toBe(composed)
})

test("throughInlineMaps takes one module of a bundle's map to its file, blanks what the module lacks and leaves the others", () => {
  const inner = {
    version: 3,
    sources: ["a.vue"],
    sourcesContent: ["<a>\nsecret();\nb();\n"],
    names: [],
    mappings: "AAEA",
  }
  const compiled = `b();\n//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(inner))}`
  const map = throughInlineMaps({
    sources: ["x.ts", "app/a.vue", "y.ts"],
    sourcesContent: ["x();", compiled, "y();"],
    mappings: "AAAA,ICAA,IACA,ICDA",
  })
  expect(map.sources).toEqual(["x.ts", "app/a.vue", "y.ts"])
  expect(map.sourcesContent).toEqual(["x();", "   \n         \nb();\n", "y();"])
  expect(map.mappings.split(",")).toHaveLength(4)
  const at = createSourceMapper(map)
  expect(at(1, 1)).toMatchObject({ source: "x.ts", line: 1, column: 1 })
  expect(at(1, 5)).toMatchObject({ source: "app/a.vue", line: 3, column: 1 })
  expect(at(1, 13)).toMatchObject({ source: "y.ts", line: 1, column: 1 })
  const plain = { sources: ["x.ts"], sourcesContent: ["x();"], mappings: "AAAA" }
  expect(throughInlineMaps(plain)).toBe(plain)
})

test("throughInlineMap maps a position of a plugin output to the original, and leaves any other position alone", () => {
  const original = "<template>\n  <p>{{ boom() }}</p>\n</template>\n"
  const mappings = mergeMappings([{ map: { mappings: "AAAA" }, line: 2, sourceLine: 1, sourceColumn: 5 }])
  const inline = Buffer.from(
    JSON.stringify({ version: 3, sources: ["a.vue"], sourcesContent: [original], names: [], mappings }),
  ).toString("base64")
  const output = `const a = 1;\nconst b = 2;\nexport default {};\n//# sourceMappingURL=data:application/json;base64,${inline}\n`
  const position = { source: "file:///app/a.vue", line: 3, column: 8, content: output }
  expect(hasInlineMap(output)).toBe(true)
  expect(throughInlineMap(position)).toEqual({ source: "file:///app/a.vue", line: 2, column: 6, content: original })
  const plain = { source: "file:///app/b.ts", line: 3, column: 1, content: "x\n//# sourceMappingURL=b.ts.map\n" }
  expect(hasInlineMap(plain.content)).toBe(false)
  expect(throughInlineMap(plain)).toBe(plain)
  const unmapped = { ...position, line: 1 }
  expect(throughInlineMap(unmapped)).toBe(unmapped)
  const broken = { ...position, content: "x\n//# sourceMappingURL=data:application/json;base64,e30=\n" }
  expect(throughInlineMap(broken)).toBe(broken)
})

test("ignoreListOf lists node_modules and Hamur runtime sources in both path forms", () => {
  const sources = [
    "../../app/pages/index.ts",
    "../../node_modules/react-dom/index.js",
    "node_modules/hamur/src/runtime/client.ts",
    "../packages/hamur/src/runtime/head.ts",
    "../packages/adapter-react/src/runtime/page.ts",
    "../packages/adapter-react/src/index.ts",
    "C:\\app\\node_modules\\vue\\index.js",
    "app/my_node_modules/x.ts",
  ]
  expect(ignoreListOf(sources)).toEqual([1, 2, 3, 4, 6])
  expect(withIgnoreList({ sources: ["a.ts", "node_modules/b.js"] }).x_google_ignoreList).toEqual([1])
})

test("mergeMappings breaks column ties in piece order even when the pieces start out of order", () => {
  expect(
    mergeMappings([
      { line: 1, sourceLine: 2, map: { mappings: "AAAAA" } },
      { line: 0, map: { mappings: "AAAA;AAAA,CAAC" } },
    ]),
  ).toBe("AAAA;AAEA,AAFA,CAAC")
})

test("mergeMappings counts unmapped columns, sorts backwards deltas and drops trailing empty lines", () => {
  expect(mergeMappings([{ line: 2, map: { mappings: "E,GCAA,DAAC;;;A" } }])).toBe(";;IAAC,CAAD")
  expect(mergeMappings([{ line: 5, map: { mappings: "A;E" } }])).toBe("")
  expect(() => mergeMappings([{ line: 0, map: { mappings: "AAAA;A?A,AAAA" } }])).toThrow(
    'Invalid source map mapping "A?A"',
  )
})

test("a generated span stops the previous mapping until the next source segment", () => {
  const at = createSourceMapper({ sources: ["page.ts"], mappings: "AAAA,K,EAAC" })
  expect(at(1, 5)?.column).toBe(1)
  expect(at(1, 6)).toBeUndefined()
  expect(at(1, 7)).toBeUndefined()
  expect(at(1, 8)?.column).toBe(2)
})
