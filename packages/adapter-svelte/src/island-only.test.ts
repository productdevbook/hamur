import { describe, expect, test } from "bun:test"
import { svelteIslandUses } from "./island-only.ts"

const page = (markup: string, script = "", names = "X") =>
  `<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
${names
  .split(" ")
  .map((name) => `  import ${name} from "#app/islands/vue/${name}"`)
  .join("\n")}
  ${script}
</script>

${markup}
`

const uses = (source: string, ...bindings: string[]) =>
  [...svelteIslandUses(source, "app/pages/x.svelte", bindings).only].sort()

const kinds = (source: string, ...bindings: string[]) =>
  svelteIslandUses(source, "app/pages/x.svelte", bindings).kept.map(({ binding, kind, on }) => ({
    binding,
    kind,
    ...(on === undefined ? {} : { on }),
  }))

describe("svelteIslandUses", () => {
  test("an Island with on=only and the binding as its component is only", () => {
    expect(uses(page('<Island component={X} on="only" />'), "X")).toEqual(["X"])
  })

  test("the literal forms of on", () => {
    for (const on of ['on="only"', 'on={"only"}', "on={'only'}"])
      expect(uses(page(`<Island component={X} ${on} />`), "X")).toEqual(["X"])
  })

  test("on that is not a literal keeps the island", () => {
    for (const on of [
      "on={ON}",
      "{on}",
      'on={cond ? "only" : "load"}',
      "on={props.on}",
      "on",
      'on=""',
      'on="visible"',
      "on={`only`}",
      "",
    ])
      expect(uses(page(`<Island component={X} ${on} />`, 'const ON = "only"'), "X")).toEqual([])
  })

  test("a spread or a directive keeps the island", () => {
    for (const extra of ["{...props}", "bind:this={el}", "use:action"])
      expect(uses(page(`<Island component={X} on="only" ${extra} />`), "X")).toEqual([])
  })

  test("props and persist do not keep it", () => {
    expect(
      uses(page('<Island component={X} props={{ start: 1 }} on="only" persist="p" fallback={wait} />'), "X"),
    ).toEqual(["X"])
  })

  test("children keep the island, the fallback snippet does not", () => {
    expect(uses(page('<Island component={X} on="only"><p>kid</p></Island>'), "X")).toEqual([])
    expect(uses(page('<Island component={X} on="only">text</Island>'), "X")).toEqual([])
    expect(
      uses(page('<Island component={X} on="only">{#snippet fallback()}<p>Loading</p>{/snippet}</Island>'), "X"),
    ).toEqual(["X"])
    expect(
      uses(
        page(
          '<Island component={X} on="only">\n  <!-- c -->\n  {#snippet fallback()}<p>Loading</p>{/snippet}\n</Island>',
        ),
        "X",
      ),
    ).toEqual(["X"])
    expect(
      uses(page('<Island component={X} on="only">{#snippet fallback()}x{/snippet}<p>kid</p></Island>'), "X"),
    ).toEqual([])
  })

  test("an Island inside a fallback is judged by its own use", () => {
    const outer = (inner: string) =>
      `<Island component={X} on="only">{#snippet fallback()}<Island component={Y} ${inner} />{/snippet}</Island>`
    expect(uses(page(outer('on="load"'), "", "X Y"), "X", "Y")).toEqual(["X"])
    expect(uses(page(outer('on="only"'), "", "X Y"), "X", "Y")).toEqual(["X", "Y"])
  })

  test("a use in an each block over a map keeps the island", () => {
    const map = "const all = { X }"
    expect(
      uses(page('{#each Object.values(all) as item}<Island component={item} on="only" />{/each}', map), "X"),
    ).toEqual([])
    expect(uses(page('{#each [1, 2] as n}<Island component={X} props={{ n }} on="only" />{/each}'), "X")).toEqual(["X"])
  })

  test("the name anywhere else keeps the island", () => {
    const only = '<Island component={X} on="only" />'
    expect(uses(page(only, "const all = [X]"), "X")).toEqual([])
    expect(uses(page(only, "console.log(X)"), "X")).toEqual([])
    expect(uses(page(only, "// X"), "X")).toEqual([])
    expect(uses(page(only, 'const label = "X"'), "X")).toEqual([])
    expect(uses(page(`${only}\n<p>{X}</p>`), "X")).toEqual([])
    expect(uses(page(`${only}\n<X />`), "X")).toEqual([])
    expect(uses(page(`${only}\n<Island component={X} on="visible" />`), "X")).toEqual([])
    expect(uses(page(`${only}\n<svelte:component this={X} />`), "X")).toEqual([])
  })

  test("an expression holding the binding is a use of it", () => {
    expect(uses(page('<Island component={examples[name]} on="only" />', "", "examples"), "examples")).toEqual([
      "examples",
    ])
  })

  test("each binding is judged apart", () => {
    const markup = '<Island component={A} on="only" /><Island component={B} on="load" />'
    expect(uses(page(markup, "", "A B"), "A", "B")).toEqual(["A"])
  })

  test("a binding that is never rendered keeps the island", () => {
    expect(uses(page("<p>none</p>"), "X")).toEqual([])
  })

  test("Island under another name, from a module script, and one that is not the adapter's", () => {
    const aliased = `<script lang="ts">
  import { Island as Host } from "@hamur/adapter-svelte"
  import X from "#app/islands/vue/X"
</script>
<Host component={X} on="only" />`
    expect(uses(aliased, "X")).toEqual(["X"])
    const module = `<script module lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import X from "#app/islands/vue/X"
</script>
<Island component={X} on="only" />`
    expect(uses(module, "X")).toEqual(["X"])
    expect(uses(aliased.replace("@hamur/adapter-svelte", "./other"), "X")).toEqual([])
    expect(uses(page('<Island component={X} on="only" />').replace("{ Island }", "{ type Island }"), "X")).toEqual([])
  })

  test("a file that does not parse keeps the island", () => {
    expect(uses("<script>import X from 'x'</script><Island component={X", "X")).toEqual([])
  })

  test("the markup's text and a static attribute's value are not uses", () => {
    const only = '<Island component={X} on="only" />'
    expect(uses(page(`<h1>X</h1>\n${only}`), "X")).toEqual(["X"])
    expect(uses(page(`<p title="X" class="X-card">X marks it</p>\n${only}`), "X")).toEqual(["X"])
    expect(
      uses(page('<Island component={X} on="only">{#snippet fallback()}Loading X{/snippet}</Island>'), "X"),
    ).toEqual(["X"])
  })

  test("an expression, a tag or a directive using the name still keeps the island", () => {
    const only = '<Island component={X} on="only" />'
    for (const use of [
      "<p title={X.name}></p>",
      "<p>{X}</p>",
      "{#if X}<p></p>{/if}",
      "<button onclick={() => open(X)}></button>",
    ])
      expect(uses(page(`${only}\n${use}`), "X")).toEqual([])
  })

  test("kept tells why each binding keeps its island", () => {
    const markup = [
      '<Island component={A} on="visible" />',
      "<Island component={B} on={mode} />",
      '<Island component={C} on="only" {...extra} />',
      '<Island component={D} on="only" />',
      '<Island component={F} on="only"><p>kid</p></Island>',
    ].join("\n")
    expect(kinds(page(markup, "const list = [D]", "A B C D E F"), "A", "B", "C", "D", "E", "F")).toEqual([
      { binding: "A", kind: "renders" },
      { binding: "B", kind: "on", on: "on={mode}" },
      { binding: "C", kind: "spread" },
      { binding: "D", kind: "value" },
      { binding: "E", kind: "unused" },
      { binding: "F", kind: "renders" },
    ])
    expect(kinds(page('<Island component={X} on="only" />'), "X")).toEqual([])
  })
})
