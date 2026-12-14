import { expect, test } from "bun:test"
import { installMdi } from "./adapters/test/support.ts"
import { getServerCollection } from "./runtime/icons.ts"
import { loadIconCollections } from "./testing.ts"

installMdi()

test("loadIconCollections puts the installed collection in the registry a server render reads", () => {
  expect(getServerCollection("mdi")?.icons.home).toBeDefined()
})

test("a prefix that is not installed throws, naming the prefix and where it looked", () => {
  expect(() => loadIconCollections(["lucide"])).toThrow(
    `loadIconCollections: collection "lucide" is not installed; looked for node_modules/@iconify-json/lucide/icons.json or node_modules/@iconify/json/json/lucide.json from ${process.cwd()} up. Add @iconify-json/lucide to the app's devDependencies`,
  )
})

test("a collection that is not installed throws HAMUR_E5909", () => {
  expect(() => loadIconCollections(["lucide"])).toThrow(expect.objectContaining({ code: "HAMUR_E5909" }))
})

test("a name that is no collection prefix throws before any file is read", () => {
  expect(() => loadIconCollections(["../mdi"])).toThrow('loadIconCollections: "../mdi" is not a collection prefix')
  expect(() => loadIconCollections(["../mdi"])).toThrow(expect.objectContaining({ code: "HAMUR_E5908" }))
})
