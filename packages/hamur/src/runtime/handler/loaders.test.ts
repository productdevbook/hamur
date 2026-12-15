import { expect, test } from "bun:test"
import type { LazyRoute } from "../../app/routes.ts"
import { loadFileOf } from "./loaders.ts"

const route = (loaderFile?: string) => ({ name: "x", ...(loaderFile ? { loaderFile } : {}) }) as unknown as LazyRoute

test("the load file runs from app/ on, with / between its segments, on every platform", () => {
  expect(loadFileOf(route("/srv/site/app/pages/x.load.ts"))).toBe("app/pages/x.load.ts")
  expect(loadFileOf(route("D:\\a\\_temp\\hamur-app-x\\app\\pages\\x.load.ts"))).toBe("app/pages/x.load.ts")
  expect(loadFileOf(route("D:/a/_temp/hamur-app-x\\app/pages\\x.load.ts"))).toBe("app/pages/x.load.ts")
  expect(loadFileOf(route())).toBe("x")
})
