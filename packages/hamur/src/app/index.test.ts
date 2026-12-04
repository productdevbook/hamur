import { expect, test } from "bun:test"
import * as adapter from "../adapter/index.ts"
import * as app from "./index.ts"
import type { LoaderContext } from "./index.ts"
import type { HamurEvent } from "../server/event.ts"
// @ts-expect-error LoaderEvent left hamur/app: LoaderContext.event is a HamurEvent
import type { LoaderEvent } from "./index.ts"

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

test("LoaderEvent is gone from hamur/app; the event of a loader is a HamurEvent", () => {
  const same: LoaderContext["event"] extends HamurEvent
    ? HamurEvent extends LoaderContext["event"]
      ? true
      : false
    : false = true
  const gone: LoaderEvent | undefined = undefined
  expect([same, gone]).toEqual([true, undefined])
})
