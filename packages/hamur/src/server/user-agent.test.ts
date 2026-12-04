import { describe, expect, test } from "bun:test"
import { createEvent } from "./event.ts"
import { getUserAgent } from "./user-agent.ts"

const event = (ua: string, headers: Record<string, string> = {}) =>
  createEvent(new Request("http://localhost/x", { headers: { "user-agent": ua, ...headers } }))

const CHROME_HINTS = { "sec-ch-ua": '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"' }

interface Row {
  name: string
  ua: string
  headers?: Record<string, string>
  expected: Record<string, unknown>
}

const ROWS: Row[] = [
  {
    name: "Chrome on Windows",
    ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    expected: {
      isBot: false,
      browser: { name: "Chrome", version: "124.0.0.0" },
      engine: { name: "Blink", version: "124.0.0.0" },
      os: { name: "Windows", version: "10" },
      device: { type: "desktop" },
      cpu: { architecture: "amd64" },
    },
  },
  {
    name: "Safari on iPhone",
    ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
    expected: {
      browser: { name: "Safari", version: "17.4" },
      engine: { name: "WebKit", version: "605.1.15" },
      os: { name: "iOS", version: "17.4" },
      device: { type: "mobile", vendor: "Apple", model: "iPhone" },
      cpu: {},
    },
  },
  {
    name: "Firefox on Windows",
    ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
    expected: {
      browser: { name: "Firefox", version: "125.0" },
      engine: { name: "Gecko", version: "125.0" },
      os: { name: "Windows", version: "10" },
      device: { type: "desktop" },
      cpu: { architecture: "amd64" },
    },
  },
  {
    name: "Edge on Windows",
    ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0",
    expected: {
      browser: { name: "Edge", version: "124.0.0.0" },
      engine: { name: "Blink", version: "124.0.0.0" },
      os: { name: "Windows" },
    },
  },
  {
    name: "Samsung Internet on a Galaxy phone",
    ua: "Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36",
    expected: {
      browser: { name: "Samsung Internet", version: "24.0" },
      engine: { name: "Blink", version: "117.0.0.0" },
      os: { name: "Android", version: "13" },
      device: { type: "mobile", vendor: "Samsung", model: "SM-S918B" },
    },
  },
  {
    name: "Chrome on an Android tablet",
    ua: "Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    expected: {
      browser: { name: "Chrome", version: "124.0.0.0" },
      os: { name: "Android", version: "13" },
      device: { type: "tablet", vendor: "Samsung", model: "SM-X710" },
    },
  },
  {
    name: "Chrome on Android with a reduced user agent and client hints",
    ua: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
    headers: { ...CHROME_HINTS, "sec-ch-ua-mobile": "?1", "sec-ch-ua-platform": '"Android"' },
    expected: {
      browser: { name: "Chrome", version: "124.0.0.0" },
      os: { name: "Android", version: "10" },
      device: { type: "mobile" },
    },
  },
  {
    name: "client hints win over the user agent string",
    ua: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    headers: {
      "sec-ch-ua": '"Chromium";v="124", "Microsoft Edge";v="124", "Not-A.Brand";v="99"',
      "sec-ch-ua-platform": '"Windows"',
      "sec-ch-ua-mobile": "?0",
    },
    expected: {
      browser: { name: "Edge", version: "124" },
      engine: { name: "Blink", version: "124.0.0.0" },
      os: { name: "Windows" },
      device: { type: "desktop" },
      cpu: { architecture: "amd64" },
    },
  },
  {
    name: "Safari on a Mac",
    ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
    expected: {
      browser: { name: "Safari", version: "17.4" },
      engine: { name: "WebKit" },
      os: { name: "macOS", version: "10.15.7" },
      device: { type: "desktop", vendor: "Apple", model: "Macintosh" },
    },
  },
  {
    name: "Chrome on iPhone",
    ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1",
    expected: {
      browser: { name: "Chrome", version: "124.0.6367.88" },
      engine: { name: "WebKit", version: "605.1.15" },
      os: { name: "iOS", version: "17.4" },
      device: { type: "mobile" },
    },
  },
  {
    name: "Firefox on Android",
    ua: "Mozilla/5.0 (Android 14; Mobile; rv:125.0) Gecko/125.0 Firefox/125.0",
    expected: {
      browser: { name: "Firefox", version: "125.0" },
      engine: { name: "Gecko", version: "125.0" },
      os: { name: "Android", version: "14" },
      device: { type: "mobile" },
    },
  },
  {
    name: "Safari on iPad",
    ua: "Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
    expected: {
      browser: { name: "Safari", version: "17.4" },
      os: { name: "iOS", version: "17.4" },
      device: { type: "tablet", vendor: "Apple", model: "iPad" },
    },
  },
  {
    name: "PlayStation 4",
    ua: "Mozilla/5.0 (PlayStation 4 11.00) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.4 Safari/605.1.15",
    expected: {
      browser: { name: "Safari", version: "15.4" },
      os: { name: "PlayStation", version: "11.00" },
      device: { type: "console", vendor: "Sony", model: "PlayStation 4" },
    },
  },
  {
    name: "Xbox One",
    ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/48.0.2564.82 Safari/537.36 Edge/20.02",
    expected: {
      browser: { name: "Edge", version: "20.02" },
      engine: { name: "EdgeHTML", version: "20.02" },
      device: { type: "console", vendor: "Microsoft", model: "Xbox One" },
    },
  },
  {
    name: "Samsung Tizen TV",
    ua: "Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36",
    expected: {
      os: { name: "Tizen", version: "6.0" },
      engine: { name: "WebKit", version: "537.36" },
      device: { type: "tv", vendor: "Samsung" },
    },
  },
  {
    name: "LG webOS TV",
    ua: "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.36 WebAppManager",
    expected: {
      browser: { name: "Chrome", version: "87.0.4280.88" },
      os: { name: "webOS" },
      device: { type: "tv", vendor: "LG" },
    },
  },
  {
    name: "Galaxy Watch",
    ua: "Mozilla/5.0 (Linux; Tizen 4.0; SAMSUNG SM-R800) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/2.0 Chrome/56.0.2924.0 Mobile Safari/537.36",
    expected: {
      browser: { name: "Samsung Internet", version: "2.0" },
      os: { name: "Tizen", version: "4.0" },
      device: { type: "wearable", vendor: "Samsung", model: "SM-R800" },
    },
  },
  {
    name: "Googlebot smartphone",
    ua: "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.6367.60 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    expected: { isBot: true, device: { type: "mobile", vendor: "Google", model: "Nexus 5X" } },
  },
  {
    name: "bingbot",
    ua: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    expected: { isBot: true },
  },
  {
    name: "GPTBot",
    ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)",
    expected: { isBot: true },
  },
  {
    name: "curl",
    ua: "curl/8.4.0",
    expected: { isBot: true },
  },
]

describe("getUserAgent over real user agent strings", () => {
  test("the table has at least 20 strings", () => {
    expect(ROWS.length).toBeGreaterThanOrEqual(20)
  })

  for (const row of ROWS) {
    test(row.name, () => {
      const parsed = getUserAgent(event(row.ua, row.headers))
      expect(parsed.ua).toBe(row.ua)
      expect(parsed).toMatchObject({ isBot: false, ...row.expected })
    })
  }
})

describe("getUserAgent", () => {
  test("a bot with no browser parts has empty parts, and a request without the header has an empty string", () => {
    const bot = getUserAgent(event("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)"))
    expect([bot.browser, bot.engine, bot.os, bot.device, bot.cpu]).toEqual([{}, {}, {}, {}, {}])
    const bare = getUserAgent(createEvent(new Request("http://localhost/x")))
    expect(bare).toEqual({ ua: "", isBot: false, browser: {}, engine: {}, os: {}, device: {}, cpu: {} })
  })

  test("is read once per event", () => {
    const one = event("curl/8.4.0")
    expect(getUserAgent(one)).toBe(getUserAgent(one))
  })

  test("Sec-CH-UA-Mobile ?1 makes a mobile, and ?0 turns a phone user agent on Android into a tablet", () => {
    const desktopString =
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    expect(getUserAgent(event(desktopString, { "sec-ch-ua-mobile": "?1" })).device.type).toBe("mobile")
    const phone =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
    expect(getUserAgent(event(phone, { "sec-ch-ua-mobile": "?0" })).device.type).toBe("tablet")
  })

  test("a Chromium-only brand list keeps the browser the string names", () => {
    const ua =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    const parsed = getUserAgent(event(ua, { "sec-ch-ua": '"Chromium";v="124", "Not-A.Brand";v="99"' }))
    expect(parsed.browser).toEqual({ name: "Chrome", version: "124.0.0.0" })
  })
})
