import { expect, test } from "bun:test"
import { typesTemplate } from "./types.ts"

test("scripts.d.ts names each configured script for useScripts(): a built-in entry with its SDK type, the others unknown", () => {
  expect(typesTemplate(["googleAnalytics"], ["customWidget", "support"])).toBe(`declare module "@hamur/scripts" {
  interface HamurScripts {
    "googleAnalytics": import("@hamur/scripts").ScriptRegistryApis["googleAnalytics"];
    "customWidget": unknown;
    "support": unknown;
  }
}
export {};
`)
  expect(typesTemplate([], [])).toBe("export {};\n")
})
