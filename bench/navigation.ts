// What a visitor feels on a slow phone: the time from a click on a link to the painted next page, in Chrome.
import { launchChrome, openCdpPage } from "../packages/hamur/src/test/browser/cdp.ts"
import type { Driver } from "../packages/hamur/src/test/browser/driver.ts"
import { findChrome } from "../packages/hamur/src/test/browser/find.ts"
import { median } from "./lib.ts"
import { NAV_ROUNDS } from "./readme.ts"

export interface NavigationTarget {
  id: string
  origin: string
}

/** Milliseconds from the click to the painted page, one per counted round. */
export interface Navigation {
  first: number[]
  hover: number[]
  second: number[]
}

export const PHONE = {
  cpuRate: 4,
  network: { offline: false, latency: 150, downloadThroughput: 204_800, uploadThroughput: 96_000 },
}

const HOVER_MS = 400
const PAINT_TIMEOUT_MS = 20_000
const IDLE_MS = 500
const SETTLE_MS = 300

// Runs in every document of the page. The click time is kept in sessionStorage, and the page that lands on a full page
// load (Astro) arms itself from the text stored before the click, so one wall-clock difference covers both kinds.
const INIT = `(() => {
  try { sessionStorage } catch { return }
  const read = (key) => sessionStorage.getItem("__nav" + key)
  addEventListener("click", () => sessionStorage.setItem("__navt0", String(performance.timeOrigin + performance.now())), { capture: true })
  const arm = (text) => {
    window.__navDone = null
    const seen = () =>
      read("t0") !== null &&
      document.querySelector("h1")?.textContent === text &&
      (text !== "Posts" || document.querySelectorAll("h2").length === 20)
    const observer = new MutationObserver(() => {
      if (!seen()) return
      observer.disconnect()
      requestAnimationFrame(() => {
        const channel = new MessageChannel()
        channel.port1.onmessage = () => { window.__navDone = performance.timeOrigin + performance.now() - Number(read("t0")) }
        channel.port2.postMessage(0)
      })
    })
    observer.observe(document, { subtree: true, childList: true, characterData: true })
  }
  window.__navArm = (text) => {
    sessionStorage.removeItem("__navt0")
    sessionStorage.setItem("__navtext", text)
    arm(text)
  }
  const text = read("text")
  if (text) arm(text)
})()`

const sleep = (ms: number) => Bun.sleep(ms)

export function chromeOrThrow(): string {
  const executable = findChrome()
  if (!executable)
    throw new Error("bench navigation: no Chrome found; set BUN_CHROME_PATH to a Chrome or Chromium executable")
  return executable
}

async function settle(driver: Driver): Promise<void> {
  let inflight = 0
  let idleSince = Date.now()
  const touch = (change: number) => () => {
    inflight += change
    if (inflight <= 0) idleSince = Date.now()
  }
  driver.on!("Network.requestWillBeSent", touch(1))
  driver.on!("Network.loadingFinished", touch(-1))
  driver.on!("Network.loadingFailed", touch(-1))
  const end = Date.now() + 30_000
  while (Date.now() < end && !(inflight <= 0 && Date.now() - idleSince >= IDLE_MS)) await sleep(50)
  await sleep(SETTLE_MS)
}

async function go(driver: Driver, href: string, text: string, hover: boolean): Promise<number> {
  await driver.evaluate(`window.__navArm(${JSON.stringify(text)})`)
  const link = `document.querySelector('nav a[href="${href}"]')`
  if (hover) {
    const box = (await driver.evaluate(
      `(() => { const r = ${link}.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`,
    )) as { x: number; y: number }
    const mouse = (type: string, x: number, y: number, buttons: number) =>
      driver.send!("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 })
    await mouse("mouseMoved", 900, 700, 0)
    await mouse("mouseMoved", box.x, box.y, 0)
    await sleep(HOVER_MS)
    await mouse("mousePressed", box.x, box.y, 1)
    await mouse("mouseReleased", box.x, box.y, 0)
  } else {
    await driver.evaluate(`${link}.click(); 0`)
  }
  const end = Date.now() + PAINT_TIMEOUT_MS
  while (Date.now() < end) {
    const done = await driver.evaluate("window.__navDone").catch(() => null)
    if (typeof done === "number") return done
    await sleep(25)
  }
  throw new Error(`bench navigation: ${href} did not paint within ${PAINT_TIMEOUT_MS / 1000} s after the click`)
}

async function visit(
  chrome: Awaited<ReturnType<typeof launchChrome>>,
  origin: string,
  hover: boolean,
): Promise<number[]> {
  const driver = await openCdpPage(chrome, 1280, 800)
  try {
    await driver.send!("Page.enable")
    await driver.send!("Network.enable")
    await driver.send!("Page.addScriptToEvaluateOnNewDocument", { source: INIT })
    await driver.send!("Network.emulateNetworkConditions", PHONE.network)
    await driver.send!("Emulation.setCPUThrottlingRate", { rate: PHONE.cpuRate })
    await driver.navigate(`${origin}/`)
    await settle(driver)
    const first = await go(driver, "/posts", "Posts", hover)
    if (hover) return [first]
    await sleep(200)
    await go(driver, "/", "Benchmark app", false)
    await sleep(200)
    return [first, await go(driver, "/posts", "Posts", false)]
  } finally {
    await driver.close()
  }
}

async function attempt<T>(what: string, work: () => Promise<T>, log: (line: string) => void): Promise<T> {
  try {
    return await work()
  } catch (error) {
    log(`${what}: ${(error as Error).message}; trying once more`)
    return work()
  }
}

/**
 * Every round visits every target once, in an order that moves by one each round, each in a browser context of its own: a
 * click without hover to `/posts`, back home, a second click to `/posts`, then in a second context a visit that hovers the
 * link for 400 ms first. The first round is dropped.
 */
export async function measureNavigation(
  targets: NavigationTarget[],
  rounds = NAV_ROUNDS,
  log: (line: string) => void = console.log,
): Promise<Record<string, Navigation>> {
  const chrome = await launchChrome(chromeOrThrow())
  const out = Object.fromEntries(targets.map(({ id }) => [id, { first: [], hover: [], second: [] }])) as Record<
    string,
    Navigation
  >
  try {
    for (let round = 0; round <= rounds; round++) {
      for (let i = 0; i < targets.length; i++) {
        const { id, origin } = targets[(i + round) % targets.length]!
        const [first, second] = await attempt(`${id} click`, () => visit(chrome, origin, false), log)
        const [hover] = await attempt(`${id} hover`, () => visit(chrome, origin, true), log)
        log(
          `navigation ${id} round ${round}${round ? "" : " (dropped)"}: first ${first!.toFixed(0)} ms, after hover ${hover!.toFixed(0)} ms, second ${second!.toFixed(0)} ms`,
        )
        if (round === 0) continue
        out[id]!.first.push(first!)
        out[id]!.hover.push(hover!)
        out[id]!.second.push(second!)
      }
    }
  } finally {
    await chrome.close()
  }
  return out
}

export const medians = ({ first, hover, second }: Navigation) => ({
  first: median(first),
  hover: median(hover),
  second: median(second),
})
