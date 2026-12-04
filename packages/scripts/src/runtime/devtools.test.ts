import { afterEach, expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { consentOf } from "./consent.ts"
import { SCRIPTS_HOOK } from "../devtools-model.ts"
import { createScriptsHook, devHook, triggerName } from "./devtools.ts"
import type { ScriptInstance } from "./script.ts"
import { createStatus } from "./status.ts"
import { idleTrigger } from "./triggers.ts"

afterEach(() => {
  for (const name of ["document", SCRIPTS_HOOK]) delete (globalThis as Record<string, unknown>)[name]
})

const fake = (key: string, src: string): ScriptInstance<unknown> =>
  ({ key, src, status: createStatus("awaitingLoad"), error: () => undefined }) as unknown as ScriptInstance<unknown>
const app = () => ({}) as AppContext

test("list() gives each script its src, trigger, status and the timeline of its status changes", () => {
  const hook = createScriptsHook()
  const one = fake("plausible", "https://plausible.io/js/script.js")
  hook.track(app(), one, "client")
  one.status.set("loading")
  one.status.set("loaded")
  const [record] = hook.list()
  expect(record).toMatchObject({
    key: "plausible",
    src: "https://plausible.io/js/script.js",
    trigger: "client",
    status: "loaded",
  })
  expect(record!.timeline.map(({ status }) => status)).toEqual(["awaitingLoad", "loading", "loaded"])
  expect(record!.timeline[2]!.at).toBeGreaterThanOrEqual(record!.timeline[0]!.at)
  expect(record).not.toHaveProperty("consent")
})

test("a script that waits for a consent category is not granted until accept() names the category; consent() lists the categories", () => {
  ;(globalThis as Record<string, unknown>).document = {}
  const hook = createScriptsHook()
  const scope = app()
  const consent = consentOf(scope)
  const ads = fake("ads", "https://ads.test/gtag.js")
  const stats = fake("stats", "https://stats.test/s.js")
  hook.track(scope, ads, consent.for("ads"))
  hook.track(scope, stats, consent.for("analytics"))
  expect(hook.list().map(({ trigger, consent }) => [trigger, consent])).toEqual([
    ["consent: ads", { category: "ads", granted: false }],
    ["consent: analytics", { category: "analytics", granted: false }],
  ])
  expect(hook.consent()).toEqual({ all: false, granted: [], denied: ["ads", "analytics"] })
  consent.accept({ analytics: true, ads: false })
  expect(hook.list().map(({ consent }) => consent!.granted)).toEqual([false, true])
  expect(hook.consent()).toEqual({ all: false, granted: ["analytics"], denied: ["ads"] })
  consent.accept()
  expect(hook.list().map(({ consent }) => consent!.granted)).toEqual([true, true])
  expect(hook.consent()).toEqual({ all: true, granted: [], denied: [] })
})

test("consent() is undefined while no app made a consent object", () => {
  const hook = createScriptsHook()
  hook.attach(app())
  expect(hook.consent()).toBeUndefined()
})

test("triggerName names the string triggers, the helpers' kinds and any other promise", () => {
  expect(triggerName("manual")).toBe("manual")
  expect(triggerName(idleTrigger().promise)).toBe("idle")
  expect(triggerName(Promise.resolve())).toBe("promise")
})

test("devHook sets the registry on window only in a browser of hamur dev", () => {
  expect(devHook()).toBeUndefined()
  expect(globalThis).not.toHaveProperty(SCRIPTS_HOOK)
})
