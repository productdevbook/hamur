import { describe, expect, test } from "bun:test"
import { vueIslandUses } from "./island-only.ts"

const sfc = (template: string, script = "", names = "X") =>
  `<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
${names
  .split(" ")
  .map((name) => `import ${name} from "#app/islands/react/${name}"`)
  .join("\n")}
${script}
</script>

<template>
${template}
</template>
`

const uses = (source: string, ...bindings: string[]) =>
  [...vueIslandUses(source, "app/pages/x.vue", bindings).only].sort()

const kinds = (source: string, ...bindings: string[]) =>
  vueIslandUses(source, "app/pages/x.vue", bindings).kept.map(({ binding, kind, on }) => ({
    binding,
    kind,
    ...(on === undefined ? {} : { on }),
  }))

describe("vueIslandUses", () => {
  test("an Island with on=only and the binding as its component is only", () => {
    expect(uses(sfc('<Island :component="X" on="only" />'), "X")).toEqual(["X"])
  })

  test("the literal forms of on", () => {
    for (const on of ['on="only"', ":on=\"'only'\"", "v-bind:on=\"'only'\""])
      expect(uses(sfc(`<Island :component="X" ${on} />`), "X")).toEqual(["X"])
  })

  test("on that is not a literal keeps the island", () => {
    for (const on of [
      ':on="ON"',
      ":on=\"cond ? 'only' : 'load'\"",
      ':on="props.on"',
      "on",
      'on=""',
      'on="visible"',
      ":on=\"'visible'\"",
      "",
    ])
      expect(uses(sfc(`<Island :component="X" ${on} />`, "const ON = 'only'"), "X")).toEqual([])
  })

  test("a v-bind object, a dynamic argument or a directive the scan does not know keeps the island", () => {
    for (const extra of ['v-bind="props"', ':[key]="value"', 'v-model="value"', "v-custom"])
      expect(uses(sfc(`<Island :component="X" on="only" ${extra} />`), "X")).toEqual([])
  })

  test("props, v-if and v-for do not keep it", () => {
    expect(
      uses(sfc('<Island v-for="n in 3" :key="n" :component="X" :props="{ start: n }" on="only" persist="p" />'), "X"),
    ).toEqual(["X"])
    expect(uses(sfc('<Island v-if="ok" :component="X" on="only" />'), "X")).toEqual(["X"])
  })

  test("children keep the island, the fallback slot does not", () => {
    expect(uses(sfc('<Island :component="X" on="only"><p>kid</p></Island>'), "X")).toEqual([])
    expect(uses(sfc('<Island :component="X" on="only">text</Island>'), "X")).toEqual([])
    expect(
      uses(sfc('<Island :component="X" on="only"><template #fallback><p>Loading</p></template></Island>'), "X"),
    ).toEqual(["X"])
    expect(
      uses(sfc('<Island :component="X" on="only"><template v-slot:fallback><p>Loading</p></template></Island>'), "X"),
    ).toEqual(["X"])
    expect(
      uses(
        sfc(
          '<Island :component="X" on="only">\n  <!-- c -->\n  <template #fallback><p>Loading</p></template>\n</Island>',
        ),
        "X",
      ),
    ).toEqual(["X"])
    expect(
      uses(sfc('<Island :component="X" on="only"><template #fallback>x</template><p>kid</p></Island>'), "X"),
    ).toEqual([])
  })

  test("an Island inside a fallback is judged by its own use", () => {
    const template = `<Island :component="X" on="only"><template #fallback><Island :component="Y" on="load" /></template></Island>`
    expect(uses(sfc(template, "", "X Y"), "X", "Y")).toEqual(["X"])
    const inner = `<Island :component="X" on="only"><template #fallback><Island :component="Y" on="only" /></template></Island>`
    expect(uses(sfc(inner, "", "X Y"), "X", "Y")).toEqual(["X", "Y"])
  })

  test("the name anywhere else keeps the island", () => {
    const only = '<Island :component="X" on="only" />'
    expect(uses(sfc(only, "const all = [X]"), "X")).toEqual([])
    expect(uses(sfc(only, "console.log(X)"), "X")).toEqual([])
    expect(uses(sfc(only, "// X"), "X")).toEqual([])
    expect(uses(sfc(only, "const label = 'X'"), "X")).toEqual([])
    expect(uses(sfc(`${only}\n<p>{{ X }}</p>`), "X")).toEqual([])
    expect(uses(sfc(`${only}\n<Island :component="X" on="visible" />`), "X")).toEqual([])
    expect(uses(sfc(`${only}\n<X />`), "X")).toEqual([])
    expect(uses(sfc(`${only}\n<component :is="X" />`), "X")).toEqual([])
    expect(uses(sfc(only, "export default { components: { X } }"), "X")).toEqual([])
  })

  test("a binding used as a tag in kebab-case keeps the island", () => {
    expect(uses(sfc('<Island :component="OnlyVue" on="only" /><only-vue />', "", "OnlyVue"), "OnlyVue")).toEqual([])
  })

  test("an expression holding the binding is a use of it", () => {
    expect(uses(sfc('<Island :component="examples[name]" on="only" />', "", "examples"), "examples")).toEqual([
      "examples",
    ])
  })

  test("each binding is judged apart", () => {
    const template = '<Island :component="A" on="only" /><Island :component="B" on="load" />'
    expect(uses(sfc(template, "", "A B"), "A", "B")).toEqual(["A"])
  })

  test("a binding that is never rendered keeps the island", () => {
    expect(uses(sfc("<p>none</p>"), "X")).toEqual([])
  })

  test("an Island import in a comment or a string is not the adapter's", () => {
    const local = (line: string) => `<script setup lang="ts">
${line}
import X from "#app/islands/react/X"
const Island = (props: object) => props
</script>
<template><Island :component="X" on="only" /></template>`
    expect(uses(local('// import { Island } from "@hamur/adapter-vue"'), "X")).toEqual([])
    expect(uses(local('/* import { Island } from "@hamur/adapter-vue" */'), "X")).toEqual([])
    expect(uses(local('const doc = `import { Island } from "@hamur/adapter-vue"`'), "X")).toEqual([])
    expect(uses(local('import type { Island as T } from "@hamur/adapter-vue"'), "X")).toEqual([])
  })

  test("a script that does not parse keeps the island", () => {
    expect(uses(sfc('<Island :component="X" on="only" />', "const = ;"), "X")).toEqual([])
  })

  test("Island under another name, in kebab-case, and in a regular script", () => {
    const aliased = `<script setup>
import { Island as Host } from "@hamur/adapter-vue"
import X from "#app/islands/react/X"
</script>
<template><Host :component="X" on="only" /></template>`
    expect(uses(aliased, "X")).toEqual(["X"])
    expect(uses(aliased.replace("<Host", "<host"), "X")).toEqual(["X"])
    const other = `<script setup>
import { Island } from "./other"
import X from "#app/islands/react/X"
</script>
<template><Island :component="X" on="only" /></template>`
    expect(uses(other, "X")).toEqual([])
  })

  test("an Island that is not the adapter's, or a file that does not parse, keeps the island", () => {
    expect(uses("<template><Island :component=", "X")).toEqual([])
    expect(uses('<template><Island :component="X" on="only" /></template>', "X")).toEqual([])
  })

  test("the template's text and a static attribute's value are not uses", () => {
    const only = '<Island :component="X" on="only" />'
    expect(uses(sfc(`<h1>X</h1>\n${only}`), "X")).toEqual(["X"])
    expect(uses(sfc(`<p title="X" class="X-card">X marks it</p>\n${only}`), "X")).toEqual(["X"])
    expect(
      uses(sfc(`<Island :component="X" on="only"><template #fallback>Loading X</template></Island>`), "X"),
    ).toEqual(["X"])
  })

  test("an expression, an interpolation or a directive using the name still keeps the island", () => {
    const only = '<Island :component="X" on="only" />'
    for (const use of ['<p :title="X.name" />', "<p>{{ X }}</p>", '<p v-if="X" />', '<p @click="open(X)" />'])
      expect(uses(sfc(`${only}\n${use}`), "X")).toEqual([])
  })

  test("kept tells why each binding keeps its island", () => {
    const template = [
      '<Island :component="A" on="visible" />',
      '<Island :component="B" :on="mode" />',
      '<Island :component="C" on="only" v-bind="extra" />',
      '<Island :component="D" on="only" />',
      '<Island :component="F" on="only"><p>kid</p></Island>',
    ].join("\n")
    expect(kinds(sfc(template, "const list = [D]", "A B C D E F"), "A", "B", "C", "D", "E", "F")).toEqual([
      { binding: "A", kind: "renders" },
      { binding: "B", kind: "on", on: ':on="mode"' },
      { binding: "C", kind: "spread" },
      { binding: "D", kind: "value" },
      { binding: "E", kind: "unused" },
      { binding: "F", kind: "renders" },
    ])
    expect(kinds(sfc('<Island :component="X" on="only" />'), "X")).toEqual([])
  })
})
