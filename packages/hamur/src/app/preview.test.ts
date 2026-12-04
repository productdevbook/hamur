import { expect, test } from "bun:test"
import { createAppContext, type AppContext } from "./app.ts"
import { createHead } from "./head.ts"
import { isPreviewMode, PREVIEW_STATE, previewDraft, startPreviewMode, usePreviewMode } from "./preview.ts"
import { createState } from "./state.ts"

const appWith = (state?: Record<string, unknown>): AppContext =>
  createAppContext({ state: createState(state), config: { public: {} }, head: createHead() })

test("the payload's draft enables preview mode and ctx.draft; ?preview=true enables preview mode alone", () => {
  const draft = appWith()
  startPreviewMode(draft, true, new URL("http://localhost/post"))
  expect([usePreviewMode(draft).enabled, previewDraft(draft)]).toEqual([true, true])

  const query = appWith()
  startPreviewMode(query, false, new URL("http://localhost/post?preview=true"))
  expect([usePreviewMode(query).enabled, previewDraft(query)]).toEqual([true, false])

  for (const search of ["", "?preview=1", "?preview=false"]) {
    const off = appWith()
    startPreviewMode(off, false, new URL(`http://localhost/post${search}`))
    expect([usePreviewMode(off).enabled, previewDraft(off)]).toEqual([false, false])
  }
})

test("a server value in the payload state does not enable preview mode in the browser; its state is kept", () => {
  const app = appWith({ [PREVIEW_STATE]: { enabled: true, draft: true, state: { token: "t" } } })
  startPreviewMode(app, false, new URL("http://localhost/post"))
  const mode = usePreviewMode(app)
  expect([mode.enabled, previewDraft(app)]).toEqual([false, false])
  expect(mode.state).toEqual({ token: "t" })
})

test("state is the app's own store, the same object across calls; a malformed value reads as disabled", () => {
  const app = appWith()
  startPreviewMode(app, false, new URL("http://localhost/?preview=true"))
  usePreviewMode(app).state.token = "cms"
  expect(usePreviewMode(app).state).toEqual({ token: "cms" })

  const broken = appWith({ [PREVIEW_STATE]: "on" })
  expect(usePreviewMode(broken)).toMatchObject({ enabled: false, state: {} })
})

test("isPreviewMode reads without writing, and is false for an app without state or with a malformed value", () => {
  const app = appWith()
  expect(isPreviewMode(app)).toBe(false)
  expect(app.state.has(PREVIEW_STATE)).toBe(false)
  startPreviewMode(app, false, new URL("http://localhost/?preview=true"))
  expect(isPreviewMode(app)).toBe(true)
  expect(isPreviewMode({} as AppContext)).toBe(false)
  expect(isPreviewMode(undefined)).toBe(false)
  expect(isPreviewMode(appWith({ [PREVIEW_STATE]: "on" }))).toBe(false)
})
