import { expect, test } from "bun:test"
import { fill } from "../shared/diagnostics/row.ts"
import { HAMUR_E2108 } from "../shared/diagnostics/server/HAMUR_E2108.ts"
import { calledFromInternals, staticReadValues } from "./static-guard.ts"

const staticReadMessage = (...args: Parameters<typeof staticReadValues>) =>
  fill(HAMUR_E2108.code, HAMUR_E2108.message, staticReadValues(...args))

const stack = (frames: string[]) => ["Error", ...frames.map((frame) => `    at ${frame}`)].join("\n")

test("the message names the load file and the frame of the read, skipping Hamur's own frames", () => {
  const frames = stack([
    "getCookie (/srv/node_modules/hamur/dist/server.js:10:5)",
    "getSession (/srv/app/pages/x.load.ts:4:12)",
    "load (/srv/app/pages/x.load.ts:9:3)",
  ])
  expect(staticReadMessage(["app/pages/x.load.ts"], 'the cookie "x"', frames)).toBe(
    'app/pages/x.load.ts reads the cookie "x"; a static page cannot read the request (at getSession app/pages/x.load.ts:4)',
  )
})

test("a read in a handler the page calls names the page's load file and the handler's frame", () => {
  const frames = stack([
    "getRequestHeader (/srv/packages/hamur/src/server/utils.ts:30:3)",
    "currentUser (/srv/app/lib/user.ts:7:10)",
    "load (/srv/app/pages/x.load.ts:3:3)",
  ])
  expect(staticReadMessage(["app/pages/x.load.ts"], 'the header "cookie"', frames)).toBe(
    'app/pages/x.load.ts reads the header "cookie"; a static page cannot read the request (at currentUser app/lib/user.ts:7)',
  )
})

test("without a usable frame the message has no frame", () => {
  expect(staticReadMessage(["app/pages/x.load.ts"], "the session", undefined)).toBe(
    "app/pages/x.load.ts reads the session; a static page cannot read the request",
  )
})

const APP = "load (/srv/app/pages/x.load.ts:9:3)"
const callerOf = (...frames: string[]) => calledFromInternals(stack(["read (/srv/guard.ts:1:1)", ...frames, APP]))

test("only the hamur package and @hamur packages are Hamur's own callers", () => {
  const from = (file: string) => callerOf(`helper (${file}:3:1)`)
  expect(from("/srv/node_modules/hamur/src/server/utils.ts")).toBe(true)
  expect(from("/srv/node_modules/@hamur/auth/src/index.ts")).toBe(true)
  expect(from("/repo/packages/hamur/src/server/utils.ts")).toBe(true)
  expect(from("C:\\srv\\node_modules\\hamur\\src\\server\\utils.ts")).toBe(true)
  expect(from("/srv/node_modules/auth-lib/index.js")).toBe(false)
  expect(from("/home/me/hamur/src/app/lib/user.ts")).toBe(false)
  expect(from("/home/me/hamur/dist/server/index.mjs")).toBe(false)
  expect(from("C:\\Users\\me\\app\\lib\\user.ts")).toBe(false)
})

test("the engine's own frames are skipped to find the caller", () => {
  expect(callerOf("fromEntries (native:1:11)")).toBe(false)
  expect(callerOf("Request (unknown)", "get (/srv/node_modules/hamur/src/app/request.ts:3:1)")).toBe(true)
})

test("a stack with no frame of the app is not Hamur's own read: Bun drops a load's tail-call frame", () => {
  const loader = stack(["read (/srv/guard.ts:1:1)", "run (/srv/node_modules/hamur/src/app/loader.ts:280:5)"])
  expect(calledFromInternals(loader)).toBe(false)
})

test("a Windows frame and Bun's anonymous frame after an await name the file and line", () => {
  const frames = stack([
    "<anonymous> (C:\\srv\\app\\pages\\x.load.ts:4:12)",
    "run (C:\\srv\\node_modules\\hamur\\src\\app\\loader.ts:280:5)",
  ])
  expect(staticReadMessage(["app/pages/x.load.ts"], 'the cookie "x"', frames)).toBe(
    'app/pages/x.load.ts reads the cookie "x"; a static page cannot read the request (at app/pages/x.load.ts:4)',
  )
})
