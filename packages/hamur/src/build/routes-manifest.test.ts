import { expect, test } from "bun:test"
import type { DevRouteTable } from "../dev/routes.ts"
import { routesManifest } from "./routes-manifest.ts"

test("an i18n copy is a page of its own named <name>___<locale>, with the base page's file, loader, layout and middleware", () => {
  const table: DevRouteTable = {
    pages: [
      {
        name: "about",
        path: "/about",
        file: "app/pages/about.ts",
        loader: "app/pages/about.load.ts",
        layout: "default",
        middleware: ["auth"],
        rules: {},
        copies: [
          { locale: "fr", path: "/fr/a-propos" },
          { locale: "de", path: "/de/ueber" },
        ],
      },
      { name: "index", path: "/", file: "app/pages/index.ts", middleware: [], rules: {} },
    ],
    serverRoutes: [
      { method: "GET", path: "/api/b", name: "b", file: "server/b.ts", rules: {} },
      { method: "GET", path: "/api/a", name: "a", file: "server/a.ts", rules: {} },
    ],
    routeRules: {},
  }
  const base = {
    file: "app/pages/about.ts",
    loader: "app/pages/about.load.ts",
    layout: "default",
    middleware: ["auth"],
  }
  expect(routesManifest(table)).toEqual({
    version: 1,
    pages: [
      { name: "index", path: "/", file: "app/pages/index.ts" },
      { name: "about", path: "/about", ...base },
      { name: "about___de", path: "/de/ueber", ...base },
      { name: "about___fr", path: "/fr/a-propos", ...base },
    ],
    server: [
      { path: "/api/a", method: "GET", file: "server/a.ts" },
      { path: "/api/b", method: "GET", file: "server/b.ts" },
    ],
  })
})
