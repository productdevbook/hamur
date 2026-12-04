import { metaNamesTest } from "../../utils/typegen-meta.ts"
import { routeErrorTest, routeNameTest } from "../../utils/typegen-route.ts"
import { routeTypesTest, typedPathsTest, typegenFixture, useFetchInputTest } from "../../utils/typegen.ts"

const fixture = typegenFixture(import.meta.dir, { compilerOptions: { jsxImportSource: "@solidjs/web" } })
routeTypesTest(fixture, "solid", (expression) => `${expression}()`)
typedPathsTest(fixture, "solid", "jsx")
routeNameTest(fixture, "solid", "jsx", { accessor: true })
routeErrorTest(fixture, "solid", (call) => `${call}()`)
useFetchInputTest(fixture, "solid")

metaNamesTest(
  fixture,
  "solid",
  "jsx",
  (call) => `${call}()`,
  (call) => `${call}[0]()`,
)
