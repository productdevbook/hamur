import { metaNamesTest } from "../../utils/typegen-meta.ts"
import { routeErrorTest, routeNameTest } from "../../utils/typegen-route.ts"
import { routeTypesTest, typedPathsTest, typegenFixture, useFetchInputTest } from "../../utils/typegen.ts"

const fixture = typegenFixture(import.meta.dir)
routeTypesTest(fixture, "preact", (expression) => expression)
typedPathsTest(fixture, "preact", "jsx")
routeNameTest(fixture, "preact", "jsx")
routeErrorTest(fixture, "preact")
useFetchInputTest(fixture, "preact")

metaNamesTest(
  fixture,
  "preact",
  "jsx",
  (call) => call,
  (call) => `${call}[0]`,
)
