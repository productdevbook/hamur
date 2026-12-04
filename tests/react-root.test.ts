import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { rootProbe } from "./react-root.ts"

let prefixed: Fixture

beforeAll(async () => {
  prefixed = await buildFixture("conformance-react", { prepare: rootProbe(`{ identifierPrefix: "x-" }`) })
}, 180_000)

afterAll(() => prefixed.close())

test("identifierPrefix shows in the useId() of the server render", async () => {
  expect(await prefixed.html("/root-probe")).toMatch(/<p id="probe">[^<]*x-[^<]*<\/p>/)
})

test("without identifierPrefix the server render has none", async () => {
  const plain = await buildFixture("conformance-react", { prepare: rootProbe() })
  try {
    expect(await plain.html("/root-probe")).not.toMatch(/<p id="probe">[^<]*x-[^<]*<\/p>/)
  } finally {
    await plain.close()
  }
})

test("a build with strictMode set still builds and renders", async () => {
  const strict = await buildFixture("conformance-react", {
    prepare: rootProbe(),
    config: { react: { strictMode: true } },
  })
  try {
    expect(await strict.html("/root-probe")).toContain("Root probe")
  } finally {
    await strict.close()
  }
})

test("the react key is a load error for a non-boolean, a non-string and outside a react app", async () => {
  await expect(
    buildFixture("conformance-react", { config: { react: { strictMode: "yes" as never } } }),
  ).rejects.toThrow(`react.strictMode must be a boolean (got "yes")`)
  await expect(
    buildFixture("conformance-react", { config: { react: { identifierPrefix: 1 as never } } }),
  ).rejects.toThrow("react.identifierPrefix must be a string (got 1)")
  await expect(buildFixture("conformance-vue", { config: { react: { strictMode: true } } })).rejects.toThrow(
    `react needs the react adapter (framework is "vue")`,
  )
})
