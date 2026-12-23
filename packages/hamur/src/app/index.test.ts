import { expect, test } from "bun:test"
import * as adapter from "../adapter/index.ts"
import * as app from "./index.ts"

const MOVED = [
  "createAppContext",
  "createAsyncData",
  "createHead",
  "createState",
  "runtimeConfigOf",
  "publicError",
  "reportClientError",
  "linkState",
  "locationHref",
  "seoMetaToHead",
  "SEO_META_KEYS",
  "HEAD_MARK",
]

test("adapter-only values are exported by hamur/adapter and not by hamur/app", () => {
  for (const name of MOVED) {
    expect(Object.keys(app)).not.toContain(name)
    expect(Object.keys(adapter)).toContain(name)
  }
})
