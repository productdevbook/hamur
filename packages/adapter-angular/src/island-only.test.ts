import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { angularIslandUses, carrySpecifiers } from "./island-only.ts"

const dir = mkdtempSync(join(import.meta.dir, ".read-"))
mkdirSync(join(dir, "app/pages"), { recursive: true })
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const page = (template: string, body = "  readonly x = X", names = "X", extra = "") =>
  `import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
${names
  .split(" ")
  .map((name) => `import ${name} from "#app/islands/react/${name}"`)
  .join("\n")}
${extra}
@Component({
  imports: [Island],
  template: \`${template}\`,
})
export default class Page {
${body}
}
`

const file = join(dir, "app/pages/x.ts")
const uses = (source: string, ...bindings: string[]) =>
  [...angularIslandUses(source, file, bindings.length ? bindings : ["X"]).only].sort()
const kinds = (source: string, ...bindings: string[]) =>
  angularIslandUses(source, file, bindings).kept.map(({ binding, kind, on }) => ({
    binding,
    kind,
    ...(on === undefined ? {} : { on }),
  }))

describe("angularIslandUses", () => {
  test("a field the template gives to a hamur-island with on=only is only", () => {
    expect(uses(page('<hamur-island [component]="x" on="only" />'))).toEqual(["X"])
    expect(uses(page('<hamur-island [component]="x" on="only"></hamur-island>'))).toEqual(["X"])
  })

  test("any modifier on the field", () => {
    for (const body of [
      "  x = X",
      "  readonly x = X",
      "  protected readonly x = X",
      "  private readonly x = X",
      "  public x = X",
      "  protected x: unknown = X",
    ])
      expect(uses(page('<hamur-island [component]="x" on="only" />', body))).toEqual(["X"])
  })

  test("the literal forms of on", () => {
    for (const on of ['on="only"', `[on]="'only'"`, `bind-on="'only'"`])
      expect(uses(page(`<hamur-island [component]="x" ${on} />`))).toEqual(["X"])
  })

  test("an on that is not the literal only keeps the island", () => {
    for (const on of [
      "",
      "on",
      'on=""',
      'on="visible"',
      "[on]=\"'visible'\"",
      '[on]="mode"',
      "[on]=\"mode() ? 'only' : 'load'\"",
      "[attr.on]=\"'only'\"",
      'on="only" [on]="\'only\'"',
    ])
      expect(uses(page(`<hamur-island [component]="x" ${on} />`, "  readonly x = X\n  mode = signal('only')"))).toEqual(
        [],
      )
  })

  test("props, a fallback, control flow and structural directives do not keep it", () => {
    const template = [
      "@if (ok) {",
      '  <hamur-island [component]="x" [props]="{ start: 1 }" on="only" persist="p" [fallback]="fb" />',
      "}",
      '@for (n of [1, 2]; track n) { <hamur-island [component]="x" on="only" /> }',
      '<hamur-island *ngIf="ok" [component]="x" on="only" />',
      "<ng-template #fb><p>Loading</p></ng-template>",
    ].join("\n")
    expect(uses(page(template, "  readonly x = X\n  ok = true"))).toEqual(["X"])
  })

  test("children keep the island", () => {
    expect(uses(page('<hamur-island [component]="x" on="only"><p>kid</p></hamur-island>'))).toEqual([])
    expect(uses(page('<hamur-island [component]="x" on="only">text</hamur-island>'))).toEqual([])
  })

  test("a use of the field other than [component] on an island keeps the island", () => {
    const only = '<hamur-island [component]="x" on="only" />'
    for (const use of [
      '<hamur-island [component]="x" on="visible" />',
      '<hamur-island [component]="ok ? x : y" on="only" />',
      '<p [title]="x.name"></p>',
      "<p>{{ x }}</p>",
      '<p (click)="open(x)"></p>',
      "@if (x) { <p>yes</p> }",
      '<ng-container *ngComponentOutlet="x" />',
      '<hamur-island [(component)]="x" on="only" />',
      "@let local = x;",
      "<p #x></p>",
    ])
      expect(uses(page(`${only}\n${use}`, "  readonly x = X\n  y = X2\n  ok = true"))).toEqual([])
  })

  test("a field that is never given to a hamur-island keeps the island", () => {
    expect(uses(page("<p>none</p>"))).toEqual([])
    expect(uses(page('<hamur-island component="x" on="only" />'))).toEqual([])
  })

  test("this.x anywhere in the class keeps the island", () => {
    const template = '<hamur-island [component]="x" on="only" />'
    for (const body of [
      "  readonly x = X\n  show() { return this.x }",
      "  readonly x = X\n  get y() { return this['x'] }",
      "  readonly x = X\n  show() { const { x } = this; return x }",
    ])
      expect(uses(page(template, body))).toEqual([])
  })

  test("a host binding of the class that uses the field keeps the island, a string that only holds its name does not", () => {
    const only = '<hamur-island [component]="x" on="only" />'
    const hosted = page(only).replace(
      "imports: [Island],",
      "imports: [Island],\n  host: { '[class.on]': 'x && true' },",
    )
    expect(uses(hosted)).toEqual([])
    const named = page(only).replace("imports: [Island],", "imports: [Island],\n  selector: 'x-page',")
    expect(uses(named)).toEqual(["X"])
    expect(uses(page(only, "  readonly x = X\n  // x\n  label = 'x'"))).toEqual(["X"])
  })

  test("the name anywhere else in the file keeps the island", () => {
    const template = '<hamur-island [component]="x" on="only" />'
    expect(uses(page(template, "  readonly x = X\n  readonly all = [X]"))).toEqual([])
    expect(uses(page(template, "  readonly x = X\n  readonly y = X"))).toEqual([])
    expect(uses(page(template, "  readonly x = X", "X", "console.log(X)"))).toEqual([])
    expect(uses(page(template, "  readonly x = X", "X", "// X"))).toEqual([])
    expect(uses(page(template, "  readonly x = X", "X", 'const label = "X"'))).toEqual([])
    expect(uses(page(template, "  readonly x = X", "X", "export { X }"))).toEqual([])
  })

  test("what is not a plain field keeps the island", () => {
    const template = '<hamur-island [component]="x" on="only" />'
    for (const body of [
      "  static readonly x = X",
      "  @Input() x = X",
      "  readonly x = wrap(X)",
      "  readonly x = X as never",
      "  readonly x = signal(X)",
      "  #x = X",
      "  constructor() { this.x = X }\n  x: unknown",
    ])
      expect(uses(page(template, body))).toEqual([])
  })

  test("the class must be a @Component that imports the adapter's Island", () => {
    const template = '<hamur-island [component]="x" on="only" />'
    const source = page(template)
    expect(uses(source.replace("imports: [Island],", "imports: [],"))).toEqual([])
    expect(uses(source.replace("imports: [Island],", ""))).toEqual([])
    expect(
      uses(source.replace('import { Island } from "@hamur/adapter-angular"', 'import { Island } from "./other"')),
    ).toEqual([])
    expect(
      uses(source.replace('import { Component } from "@angular/core"', 'import { Component } from "./other"')),
    ).toEqual([])
    expect(uses(source.replace("@Component(", "@Directive("))).toEqual([])
    expect(uses(source.replace(/@Component\(\{[\s\S]*?\}\)\n/, ""))).toEqual([])
  })

  test("a template that is not a literal or does not parse keeps the island", () => {
    const only = '<hamur-island [component]="x" on="only" />'
    expect(uses(page(only).replace(/template: `[\s\S]*?`,/, "template: TEMPLATE,"))).toEqual([])
    expect(uses(page('<hamur-island [component]="x" on="only"').replace("</main>", ""))).toEqual([])
    expect(uses(page(`${only}\n\${extra}`))).toEqual([])
  })

  test("an Island under another name, a Component under another name", () => {
    const source = page('<hamur-island [component]="x" on="only" />')
      .replace("import { Island } from", "import { Island as Host } from")
      .replace("imports: [Island]", "imports: [Host]")
      .replace("import { Component } from", "import { Component as C } from")
      .replace("@Component(", "@C(")
    expect(uses(source)).toEqual(["X"])
  })

  test("type-only imports of Island and Component are not the adapter's", () => {
    const source = page('<hamur-island [component]="x" on="only" />')
    expect(uses(source.replace("import { Island }", "import type { Island }"))).toEqual([])
    expect(uses(source.replace("import { Component }", "import { type Component }"))).toEqual([])
  })

  test("a templateUrl is read from its file", () => {
    writeFileSync(join(dir, "only.html"), '<hamur-island [component]="x" on="only" />\n<h1>X</h1>\n')
    writeFileSync(join(dir, "kept.html"), '<hamur-island [component]="x" on="only" />\n<p>{{ x }}</p>\n')
    const source = (url: string) => page("").replace(/template: ``,/, `templateUrl: ${JSON.stringify(url)},`)
    expect(uses(source("../../only.html"))).toEqual(["X"])
    expect(uses(source("../../kept.html"))).toEqual([])
    expect(uses(source("../../missing.html"))).toEqual([])
  })

  test("a name in the template's text or a static attribute is not a use of the binding", () => {
    expect(
      uses(page('<h1>X</h1><p title="X" class="X-card">X marks it</p>\n<hamur-island [component]="x" on="only" />')),
    ).toEqual(["X"])
  })

  test("each binding is judged apart", () => {
    const body = "  readonly a = A\n  readonly b = B"
    const template = '<hamur-island [component]="a" on="only" /><hamur-island [component]="b" on="load" />'
    expect(uses(page(template, body, "A B"), "A", "B")).toEqual(["A"])
  })

  test("the same field name in two components is judged in its own", () => {
    const source = `${page('<hamur-island [component]="x" on="only" />')}
@Component({ imports: [Island], template: \`<hamur-island [component]="x" on="load" />\` })
export class Other {
  readonly x = Y
}
`.replace("export default class Page", "export default class Page")
    expect(
      uses(source.replace("import X from", 'import Y from "#app/islands/react/Y"\nimport X from'), "X", "Y"),
    ).toEqual(["X"])
  })

  test("a binding that is never used keeps the island", () => {
    expect(uses(page("<p>none</p>", "", "X"))).toEqual([])
  })

  test("a file that does not parse keeps the island", () => {
    expect(uses(`${page('<hamur-island [component]="x" on="only" />')}\nconst = ;`)).toEqual([])
  })

  test("kept tells why each binding keeps its island", () => {
    const template = [
      '<hamur-island [component]="a" on="visible" />',
      '<hamur-island [component]="b" [on]="mode" />',
      '<hamur-island [component]="c" on="only" [(on)]="mode" />',
      '<hamur-island [component]="d" on="only" />',
      '<hamur-island [component]="f" on="only"><p>kid</p></hamur-island>',
    ].join("\n")
    const body =
      "  readonly a = A\n  readonly b = B\n  readonly c = C\n  readonly d = D\n  readonly f = F\n  list = [D]\n  mode = 'only'"
    expect(kinds(page(template, body, "A B C D E F"), "A", "B", "C", "D", "E", "F")).toEqual([
      { binding: "A", kind: "renders" },
      { binding: "B", kind: "on", on: '[on]="mode"' },
      { binding: "C", kind: "spread" },
      { binding: "D", kind: "value" },
      { binding: "E", kind: "unused" },
      { binding: "F", kind: "renders" },
    ])
    expect(kinds(page('<hamur-island [component]="x" on="only" />'), "X")).toEqual([])
  })

  test("the offset of a kept use points at it in the file", () => {
    const source = page('<hamur-island [component]="x" on="visible" />')
    const [use] = angularIslandUses(source, file, ["X"]).kept
    expect(source.slice(use!.offset, use!.offset + 1)).toBe("x")
    expect(source.slice(use!.offset - 13, use!.offset)).toBe('[component]="')
  })
})

describe("carrySpecifiers", () => {
  const original = `import A from "#app/islands/a"\nimport type { T } from "#app/islands/a"\nimport B from "#app/islands/b"\nimport C from "#app/islands/c"\n`
  const emitted = `import A from "#app/islands/a";\nimport B from "#app/islands/b";\nimport C from "#app/islands/c";\nconst x = import("#app/islands/b");\n`

  test("a specifier the edit changed is changed in the emitted code, a dynamic import is left", () => {
    const edited = original
      .replace('"#app/islands/b"', '"/build/b-reference.js"')
      .replace('"#app/islands/a"', '"/build/a-reference.js"')
    expect(carrySpecifiers(ts, original, edited, emitted)).toBe(
      `import A from "/build/a-reference.js";\nimport B from "/build/b-reference.js";\nimport C from "#app/islands/c";\nconst x = import("#app/islands/b");\n`,
    )
  })

  test("a specifier changed in one import and kept in another stays", () => {
    const twice = `import A from "#app/islands/a"\nimport { x } from "#app/islands/a"\n`
    const edited = twice.replace('A from "#app/islands/a"', 'A from "/build/a-reference.js"')
    expect(carrySpecifiers(ts, twice, edited, twice)).toBe(twice)
  })

  test("an unchanged file, or an edit that moved an import, leaves the emitted code as it is", () => {
    expect(carrySpecifiers(ts, original, original, emitted)).toBe(emitted)
    expect(carrySpecifiers(ts, original, `${original}import D from "d"\n`, emitted)).toBe(emitted)
  })
})
