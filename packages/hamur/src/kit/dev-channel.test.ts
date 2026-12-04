import { afterEach, expect, test } from "bun:test"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { kitState } from "./context.ts"
import { useDevChannel, type DevChannel } from "./dev.ts"
import { defineModule } from "./module.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function channelOf(dev: boolean): Promise<{ hamur: HamurContext; channel: DevChannel }> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  let channel: DevChannel | undefined
  const hamur = await createContext({
    rootDir: app.root,
    dev,
    overrides: { modules: [defineModule({ meta: { name: "test" }, setup: () => void (channel = useDevChannel()) })] },
  })
  return { hamur, channel: channel! }
}

test("under hamur dev, send broadcasts a custom message and on registers a handler", async () => {
  const { hamur, channel } = await channelOf(true)
  const sent: string[] = []
  kitState(hamur).devChannel.broadcast = (text) => void sent.push(text)
  channel.send("notes:update", { file: "a.md" })
  expect(sent).toEqual(['{"type":"custom","event":"notes:update","data":{"file":"a.md"}}'])
  const off = channel.on("notes:ping", () => {})
  expect(kitState(hamur).devChannel.handlers.get("notes:ping")?.size).toBe(1)
  off()
  expect(kitState(hamur).devChannel.handlers.get("notes:ping")?.size).toBe(0)
})

test("names and data are checked with the exact messages", async () => {
  const { channel } = await channelOf(true)
  expect(() => channel.send("update", 1)).toThrow('hamur/kit: dev event "update" must be named "<module>:<event>"')
  expect(() => channel.on("hamur:reload", () => {})).toThrow('hamur/kit: dev event "hamur:reload" is reserved')
  expect(() => channel.send("notes:update", 1n)).toThrow(
    'hamur/kit: useDevChannel().send("notes:update"): data is not JSON (',
  )
})

test("outside hamur dev the channel does nothing", async () => {
  const { hamur, channel } = await channelOf(false)
  channel.send("update", 1n)
  channel.on("update", () => {})()
  expect(kitState(hamur).devChannel.handlers.size).toBe(0)
})

test("send passes its target to the runner: pages by default, or devtools", async () => {
  const { hamur, channel } = await channelOf(true)
  const sent: Array<[string, string | undefined]> = []
  kitState(hamur).devChannel.broadcast = (text, to) => void sent.push([text, to])
  channel.send("notes:update", 1)
  channel.send("notes:update", 2, "devtools")
  expect(sent).toEqual([
    ['{"type":"custom","event":"notes:update","data":1}', "pages"],
    ['{"type":"custom","event":"notes:update","data":2}', "devtools"],
  ])
})

test("send refuses a target other than pages or devtools", async () => {
  const { channel } = await channelOf(true)
  expect(() => channel.send("notes:update", 1, "all" as never)).toThrow(
    'hamur/kit: useDevChannel().send("notes:update"): to must be "pages" or "devtools" (got "all")',
  )
})
