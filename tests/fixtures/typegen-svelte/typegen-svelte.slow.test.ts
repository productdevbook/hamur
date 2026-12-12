import { metaNamesTest } from "../../utils/typegen-meta.ts"
import { routeErrorTest, routeNameTest } from "../../utils/typegen-route.ts"
import { routeTypesTest, typedPathsTest, typegenFixture, useFetchInputTest } from "../../utils/typegen.ts"

const fixture = typegenFixture(import.meta.dir)
routeTypesTest(fixture, "svelte", (expression) => `${expression}.value`)
typedPathsTest(fixture, "svelte", "svelte", { svelteCheck: true })
routeNameTest(fixture, "svelte", "svelte", { svelteCheck: true })
routeErrorTest(fixture, "svelte", (call) => `${call}.value`)
useFetchInputTest(fixture, "svelte")

metaNamesTest(
  fixture,
  "svelte",
  "svelte",
  (call) => call,
  (call) => `${call}.value`,
)
