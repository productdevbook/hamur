import { expect, test } from "bun:test"

test("a prose file read before the app's plugins ran throws HAMUR_E3080, and is read once they did", async () => {
  // @ts-expect-error a query string gives the module a fresh state, which TypeScript cannot resolve
  const { proseFiles, setProseFiles } = (await import("./prose-files.ts?unset")) as typeof import("./prose-files.ts")
  const prose = proseFiles(["ProseA"])
  expect(Object.keys(prose)).toEqual(["ProseA"])
  expect(() => ({ ...prose })).toThrow(expect.objectContaining({ code: "HAMUR_E3080" }))
  const ProseA = () => null
  setProseFiles({ ProseA })
  expect({ ...prose }).toEqual({ ProseA })
})
