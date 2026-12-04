import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { findSources, scanClassSources, scanClassText, scanSources, scanText } from "./scan.ts"

const PREFIXES = ["mdi", "material-symbols"]

describe("scanText", () => {
  test("finds names in double, single and template literals", () => {
    const text = `const a = "mdi:home"; const b = 'mdi:account'; const c = \`mdi:cog\`;`
    expect(scanText(text, PREFIXES, "i-")).toEqual(["mdi:home", "mdi:account", "mdi:cog"])
  })

  test("reads the class forms, in a class list too, against the longest known prefix", () => {
    const text = `<span class="icon i-mdi-home"></span><i class='i-material-symbols:home-outline'></i> "i-material-symbols-star"`
    expect(scanText(text, PREFIXES, "i-")).toEqual([
      "mdi:home",
      "material-symbols:home-outline",
      "material-symbols:star",
    ])
  })

  test("follows cssSelectorPrefix", () => {
    expect(scanText(`"ic-mdi-home" "i-mdi-home"`, PREFIXES, "ic-")).toEqual(["mdi:home"])
  })

  test("ignores unknown prefixes, names with a variable, and text that is no literal", () => {
    const text = `"lucide:home" "http://example.com" \`mdi:\${kind}\` mdi:home "Mdi:Home" "mdi:" "i-lucide-home"`
    expect(scanText(text, PREFIXES, "i-")).toEqual([])
  })

  test("lists a name once", () => {
    expect(scanText(`"mdi:home" 'mdi:home' "i-mdi-home"`, PREFIXES, "i-")).toEqual(["mdi:home"])
  })
})

describe("scanClassText", () => {
  test("finds both class forms in literals and keeps each as written; a plain name is no class", () => {
    const text = `<span class="icon i-mdi-home"></span> <i class='i-material-symbols:star'></i> "mdi:account" "i-lucide-sun"`
    expect(scanClassText(text, PREFIXES, "i-")).toEqual([
      { class: "i-mdi-home", name: "mdi:home" },
      { class: "i-material-symbols:star", name: "material-symbols:star" },
    ])
  })

  test("markup inside one string literal is split into its class tokens", () => {
    expect(scanClassText(`'<span class="i-mdi-home"></span><i class=i-mdi:menu>'`, PREFIXES, "i-")).toEqual([
      { class: "i-mdi-home", name: "mdi:home" },
      { class: "i-mdi:menu", name: "mdi:menu" },
    ])
  })

  test("a stylesheet's selectors name classes, the colon escaped; a pseudo-class is not part of the name", () => {
    const text = `.i-mdi-home:hover { color: red }\n.i-mdi\\:account, .a .i-material-symbols-star { color: blue }\n.i-lucide-sun {}`
    expect(scanClassText(text, PREFIXES, "i-", true)).toEqual([
      { class: "i-mdi-home", name: "mdi:home" },
      { class: "i-mdi:account", name: "mdi:account" },
      { class: "i-material-symbols-star", name: "material-symbols:star" },
    ])
  })

  test("follows cssSelectorPrefix", () => {
    expect(scanClassText(`"i-mdi-home" "ic-mdi-home"`, PREFIXES, "ic-")).toEqual([
      { class: "ic-mdi-home", name: "mdi:home" },
    ])
  })
})

describe("findSources and scanSources", () => {
  let root: string
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "icon-scan-"))
    const files: Record<string, string> = {
      "app/pages/index.tsx": `<Icon name="mdi:home" />`,
      "app/pages/about.vue": `<Icon name="mdi:account" />`,
      "app/legacy/old.tsx": `"mdi:cog"`,
      "app/types.d.ts": `"mdi:declared"`,
      "app/.hidden/x.ts": `"mdi:hidden"`,
      "app/styles/icons.css": `.i-mdi-css { color: red }`,
      "app/content/post.md": `<span class="i-mdi-md"></span>`,
      "app/public.html": `<i class="i-mdi:html"></i>`,
      "app/notes.txt": `"mdi:text"`,
      "server/api/x.ts": `"mdi:server"`,
      "shared/utils.ts": `export const star = "mdi:star";`,
      "node_modules/pkg/index.js": `"mdi:pkg"`,
    }
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(join(root, path, ".."), { recursive: true })
      writeFileSync(join(root, path), text)
    }
  })
  afterAll(() => rmSync(root, { recursive: true, force: true }))

  const roots = () => [{ rootDir: root, dirs: [join(root, "app"), join(root, "shared")], skip: [join(root, "server")] }]
  const names = (include: string[] = [], exclude: string[] = []) => [
    ...scanSources(findSources(roots(), root, { include, exclude }), PREFIXES, "i-"),
  ]

  test("reads the app and shared folders, with the first file of each name from the app root", () => {
    expect(names().sort()).toEqual([
      ["mdi:account", "app/pages/about.vue"],
      ["mdi:cog", "app/legacy/old.tsx"],
      ["mdi:home", "app/pages/index.tsx"],
      ["mdi:html", "app/public.html"],
      ["mdi:md", "app/content/post.md"],
      ["mdi:star", "shared/utils.ts"],
    ])
  })

  test("reads css, html and md files for classes", () => {
    const found = scanClassSources(findSources(roots(), root, { include: [], exclude: [] }), PREFIXES, "i-")
    expect([...found].map(([className, { name, file }]) => `${className} ${name} ${file}`).sort()).toEqual([
      "i-mdi-css mdi:css app/styles/icons.css",
      "i-mdi-md mdi:md app/content/post.md",
      "i-mdi:html mdi:html app/public.html",
    ])
  })

  test("include narrows to its globs", () => {
    expect(
      names(["app/pages/**"])
        .map(([name]) => name)
        .sort(),
    ).toEqual(["mdi:account", "mdi:home"])
  })

  test("exclude removes its globs", () => {
    expect(
      names([], ["app/legacy/**", "shared/**"])
        .map(([name]) => name)
        .sort(),
    ).toEqual(["mdi:account", "mdi:home", "mdi:html", "mdi:md"])
  })

  test("a file in two roots is read once", () => {
    const twice = [...roots(), ...roots()]
    expect(findSources(twice, root, { include: [], exclude: [] })).toHaveLength(
      findSources(roots(), root, { include: [], exclude: [] }).length,
    )
  })
})
