import { expect, test } from "bun:test"
import { join, resolve } from "node:path"
import type { Segment } from "./build-state.ts"
import { renderEdges } from "./render-edges.ts"

const CWD = resolve("/app-root")
const at = (key: string) => join(CWD, key)

const segment = (file: string, symbol: string, code: string, extra: Partial<Segment> = {}): [string, Segment] => [
  at(`${file}_${symbol}.js`),
  {
    code,
    symbol,
    origin: file,
    file: at(file),
    ctxKind: "function",
    ctxName: "component$",
    parent: null,
    ...extra,
  },
]

const wrapper = (exports: Record<string, string>) =>
  Object.entries(exports)
    .map(
      ([name, symbol]) =>
        `const q_${symbol} = /*#__PURE__*/ qrl(()=>import("./x_${symbol}.js"), "${symbol}");\n${
          name === "default"
            ? `export default /*#__PURE__*/ componentQrl(q_${symbol});`
            : `export const ${name} = /*#__PURE__*/ componentQrl(q_${symbol});`
        }\n`,
    )
    .join("")

const SEGMENTS = new Map<string, Segment>([
  segment(
    "app/pages/page.tsx",
    "s_page",
    'import { Alpha } from "#app/components/index.ts";\nimport { useLinks } from "../links.tsx";\n',
  ),
  segment(
    "app/components/Alpha.tsx",
    "s_alpha",
    'import { Gamma } from "./index.ts";\nconst q_s_item = /*#__PURE__*/ qrl(()=>import("./Alpha.tsx_s_item.js"), "s_item");\nconst Item = /*#__PURE__*/ componentQrl(q_s_item);\n',
  ),
  segment("app/components/Alpha.tsx", "s_item", ""),
  segment("app/components/Alpha.tsx", "s_alphaTask", "", { ctxName: "useTask$", parent: "s_alpha" }),
  segment("app/components/Alpha.tsx", "s_alphaClick", "", {
    ctxKind: "eventHandler",
    ctxName: "onClick$",
    parent: "s_alpha",
  }),
  segment("app/components/Beta.tsx", "s_beta", ""),
  segment("app/components/Gamma.tsx", "s_gamma", ""),
  segment("app/links.tsx", "s_icon", ""),
])

const FILES = new Map([
  [at("app/pages/page.tsx"), wrapper({ default: "s_page" })],
  [at("app/components/Alpha.tsx"), wrapper({ Alpha: "s_alpha" })],
  [at("app/components/Beta.tsx"), wrapper({ Beta: "s_beta" })],
  [at("app/components/Gamma.tsx"), wrapper({ Gamma: "s_gamma", Delta: "s_gamma" })],
  [
    at("app/links.tsx"),
    `const q_s_icon = qrl(()=>import("./x.js"), "s_icon");\nconst Icon = componentQrl(q_s_icon);\nexport function useLinks() { return { icon: Icon }; }\n`,
  ],
])

const DISK: Record<string, string> = {
  [at("app/components/index.ts")]:
    "// every component\nexport * from './Alpha';\nexport * from './Beta';\nexport { Gamma } from './Gamma';\n",
}

const edge = (to: string, original?: string) => ({
  path: to,
  kind: "import-statement" as const,
  ...(original ? { original } : {}),
})

const METAFILE: Bun.BuildMetafile = {
  inputs: Object.fromEntries(
    Object.entries({
      "app/pages/page.tsx": [],
      "app/pages/page.tsx_s_page.js": [
        edge("app/components/index.ts", "#app/components/index.ts"),
        edge("app/links.tsx", "../links.tsx"),
      ],
      "app/components/index.ts": [
        edge("app/components/Alpha.tsx", "./Alpha"),
        edge("app/components/Beta.tsx", "./Beta"),
        edge("app/components/Gamma.tsx", "./Gamma"),
      ],
      "app/components/Alpha.tsx": [],
      "app/components/Alpha.tsx_s_alpha.js": [edge("app/components/index.ts", "./index.ts")],
      "app/components/Alpha.tsx_s_alphaTask.js": [],
      "app/components/Alpha.tsx_s_item.js": [],
      "app/components/Alpha.tsx_s_alphaClick.js": [],
      "app/components/Beta.tsx": [],
      "app/components/Beta.tsx_s_beta.js": [],
      "app/components/Gamma.tsx": [],
      "app/components/Gamma.tsx_s_gamma.js": [],
      "app/links.tsx": [],
      "app/links.tsx_s_icon.js": [],
    }).map(([key, imports]) => [key, { bytes: 1, imports }]),
  ),
  outputs: {},
}

const edges = () => renderEdges(SEGMENTS, FILES, METAFILE, CWD, (path) => DISK[path])

test("a page's default component stays under its file, and a barrel's export * brings only the component a module imports by name", () => {
  const found = edges()
  expect(found["app/pages/page.tsx"]).toEqual(["app/pages/page.tsx_s_page.js"])
  expect(found["app/pages/page.tsx_s_page.js"]).toEqual([
    "app/components/Alpha.tsx_s_alpha.js",
    "app/links.tsx_s_icon.js",
  ])
  expect(Object.values(found).flat()).not.toContain("app/components/Beta.tsx_s_beta.js")
})

test("a component's render follows its own imports through the barrel, its task and the component whose qrl it holds stay under it, and its click is in no edge", () => {
  const found = edges()
  expect(found["app/components/Alpha.tsx_s_alpha.js"]).toEqual([
    "app/components/Alpha.tsx_s_alphaTask.js",
    "app/components/Alpha.tsx_s_item.js",
    "app/components/Gamma.tsx_s_gamma.js",
  ])
  expect(Object.values(found).flat()).not.toContain("app/components/Alpha.tsx_s_alphaClick.js")
})

test("a file of named components holds no edge of its own, so a chunk that bundles it brings none of them", () => {
  const found = edges()
  for (const file of ["Alpha", "Beta", "Gamma"]) expect(found[`app/components/${file}.tsx`]).toBeUndefined()
  expect(found["app/components/index.ts"]).toBeUndefined()
})

test("a barrel the build cannot read counts every component it re-exports", () => {
  const found = renderEdges(SEGMENTS, FILES, METAFILE, CWD, () => undefined)
  expect(found["app/pages/page.tsx_s_page.js"]).toEqual([
    "app/components/Alpha.tsx_s_alpha.js",
    "app/components/Alpha.tsx_s_item.js",
    "app/components/Beta.tsx_s_beta.js",
    "app/components/Gamma.tsx_s_gamma.js",
    "app/links.tsx_s_icon.js",
  ])
})
