import { metaNamesTest } from "../../utils/typegen-meta.ts"
import { routeErrorTest, routeNameTest } from "../../utils/typegen-route.ts"
import { routeTypesTest, typedPathsTest, typegenFixture, useFetchInputTest } from "../../utils/typegen.ts"

const fixture = typegenFixture(import.meta.dir)
routeTypesTest(fixture, "html", (expression) => expression)
typedPathsTest(fixture, "html", "html")
routeNameTest(fixture, "html", "html")
routeErrorTest(fixture, "html")
useFetchInputTest(fixture, "html")

metaNamesTest(
  fixture,
  "html",
  "html",
  (call) => call,
  (call) => `${call}.value`,
)
