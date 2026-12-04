import { isBotAgent } from "../shared/bots.ts"
import type { HamurEvent } from "./event.ts"
import { assertStaticRead } from "./static-guard.ts"

/** A product's name and version, each present only when the request tells it. */
export interface UserAgentProduct {
  name?: string
  version?: string
}

export interface UserAgentDevice {
  type?: "mobile" | "tablet" | "desktop" | "console" | "tv" | "wearable"
  vendor?: string
  model?: string
}

export interface UserAgentCpu {
  architecture?: "amd64" | "arm64" | "arm" | "ia32"
}

/** The request's `User-Agent` and client hints, parsed. */
export interface UserAgent {
  /** The `User-Agent` header, `""` when absent. */
  ua: string
  isBot: boolean
  browser: UserAgentProduct
  engine: UserAgentProduct
  os: UserAgentProduct
  device: UserAgentDevice
  cpu: UserAgentCpu
}

const dotted = (version: string | undefined) => version?.replace(/_/g, ".")

const BROWSERS: Array<[RegExp, string]> = [
  [/\b(?:Edg|EdgA|EdgiOS|Edge)\/([\d.]+)/, "Edge"],
  [/\bOPR\/([\d.]+)/, "Opera"],
  [/\bOpera Mini\/([\d.]+)/, "Opera Mini"],
  [/\bSamsungBrowser\/([\d.]+)/, "Samsung Internet"],
  [/\bVivaldi\/([\d.]+)/, "Vivaldi"],
  [/\bYaBrowser\/([\d.]+)/, "Yandex"],
  [/\bUCBrowser\/([\d.]+)/, "UC Browser"],
  [/\bNintendoBrowser\/([\d.]+)/, "Nintendo Browser"],
  [/\b(?:Firefox|FxiOS)\/([\d.]+)/, "Firefox"],
  [/(?:Chrome|CriOS)\/([\d.]+)/, "Chrome"],
  [/\bChromium\/([\d.]+)/, "Chromium"],
  [/\b(?:MSIE |Trident\/.*rv:)([\d.]+)/, "IE"],
  [/\bVersion\/([\d.]+).*Safari\//, "Safari"],
]

const WINDOWS_NT: Record<string, string> = {
  "10.0": "10",
  "6.3": "8.1",
  "6.2": "8",
  "6.1": "7",
  "6.0": "Vista",
  "5.1": "XP",
}

const OSES: Array<[RegExp, string, (version: string | undefined) => string | undefined]> = [
  [/Windows Phone (?:OS )?([\d.]+)/, "Windows Phone", dotted],
  [/Windows NT ([\d.]+)/, "Windows", (version) => (version ? (WINDOWS_NT[version] ?? version) : undefined)],
  [/\bAndroid[ /-]?([\d.]+)?/, "Android", dotted],
  [/OS ([\d_]+) like Mac OS X/, "iOS", dotted],
  [/Mac OS X ([\d_.]+)/, "macOS", dotted],
  [/\bCrOS \S+ ([\d.]+)/, "ChromeOS", dotted],
  [/\bTizen[ /]([\d.]+)/, "Tizen", dotted],
  [/\bWeb0S|\bwebOS/, "webOS", () => undefined],
  [/\bPlayStation \d[ /]([\d.]+)/, "PlayStation", dotted],
  [/\bPlayStation/, "PlayStation", () => undefined],
  [/\bNintendo (?:Switch|3DS|Wii U?)/, "Nintendo", () => undefined],
  [/\bRoku\/DVP-([\d.]+)/, "Roku", dotted],
  [/\bLinux/, "Linux", () => undefined],
]

const VENDORS: Array<[RegExp, string]> = [
  [/^(?:SM-|GT-|SCH-|SGH-|SAMSUNG)/i, "Samsung"],
  [/^(?:Pixel|Nexus)/, "Google"],
  [/^(?:moto|XT\d|Motorola)/i, "Motorola"],
  [/^(?:XQ-|SO-|Sony)/, "Sony"],
  [/^(?:Redmi|Mi |POCO|Xiaomi)/i, "Xiaomi"],
  [/^(?:LM-|LG)/, "LG"],
  [/^(?:CPH|OPPO)/i, "Oppo"],
  [/^ONEPLUS/i, "OnePlus"],
  [/^(?:HUAWEI|[A-Z]{3}-A?L\d)/, "Huawei"],
  [/^(?:KF|AFT|Kindle)/, "Amazon"],
  [/^(?:TA-|Nokia)/, "Nokia"],
  [/^(?:vivo|V\d{4})/i, "Vivo"],
]

const CONSOLE = /\b(PlayStation(?: \d)?|Xbox(?: One| Series [XS])?|Nintendo (?:Switch|3DS|Wii U?))/g
const TV = /SMART-?TV|SmartTV|HbbTV|Web0S|CrKey|Roku|AppleTV|Android TV|BRAVIA|GoogleTV|\bAFT[A-Z0-9]+ Build/
const WEARABLE = /\bSM-R\d{3}|Wear ?OS|\bWatch\d/
const NOT_A_MODEL = /^(?:K|U|wv|Mobile|Tablet|[a-z]{2}-[a-z]{2})$/i

function product(ua: string, table: Array<[RegExp, string]>): UserAgentProduct {
  for (const [pattern, name] of table) {
    const found = pattern.exec(ua)
    if (found) return { name, ...(found[1] ? { version: found[1] } : {}) }
  }
  return {}
}

function operatingSystem(ua: string): UserAgentProduct {
  for (const [pattern, name, read] of OSES) {
    const found = pattern.exec(ua)
    if (!found) continue
    const version = read(found[1])
    return { name, ...(version ? { version } : {}) }
  }
  return {}
}

function engineOf(ua: string, os: UserAgentProduct): UserAgentProduct {
  const webkit = /\bAppleWebKit\/([\d.]+)/.exec(ua)
  if (os.name === "iOS" && webkit) return { name: "WebKit", version: webkit[1]! }
  const trident = /\bTrident\/([\d.]+)/.exec(ua)
  if (trident) return { name: "Trident", version: trident[1]! }
  const edgeHtml = /\bEdge\/([\d.]+)/.exec(ua)
  if (edgeHtml) return { name: "EdgeHTML", version: edgeHtml[1]! }
  const chrome = /Chrome\/([\d.]+)/.exec(ua)
  if (chrome) return { name: "Blink", version: chrome[1]! }
  if (webkit) return { name: "WebKit", version: webkit[1]! }
  const gecko = /\bGecko\/\d/.test(ua) ? /\brv:([\d.]+)/.exec(ua) : null
  return gecko ? { name: "Gecko", version: gecko[1]! } : {}
}

function vendorOf(model: string): string | undefined {
  return VENDORS.find(([pattern]) => pattern.test(model))?.[1]
}

function deviceOf(ua: string, os: UserAgentProduct): UserAgentDevice {
  const device: UserAgentDevice = {}
  const game = [...ua.matchAll(CONSOLE)].map((match) => match[1]!).sort((a, b) => b.length - a.length)[0]
  const apple = /\b(iPhone|iPad|iPod)\b/.exec(ua)
  if (game) {
    device.type = "console"
    device.model = game
    device.vendor = game.startsWith("PlayStation") ? "Sony" : game.startsWith("Xbox") ? "Microsoft" : "Nintendo"
  } else if (apple) {
    device.vendor = "Apple"
    device.model = apple[1]!
    device.type = apple[1] === "iPad" ? "tablet" : "mobile"
  } else if (/\bMacintosh\b/.test(ua)) {
    device.vendor = "Apple"
    device.model = "Macintosh"
  } else {
    const model = (/\bAndroid [\d.]+; ([^;)]+)/.exec(ua)?.[1] ?? /\bTizen [\d.]+; ([^;)]+)/.exec(ua)?.[1])
      ?.replace(/ Build\/.*$/, "")
      .replace(/^SAMSUNG /, "")
      .trim()
    if (model && !NOT_A_MODEL.test(model)) {
      device.model = model
      const vendor = vendorOf(model)
      if (vendor) device.vendor = vendor
    }
  }
  if (!device.type) {
    if (WEARABLE.test(ua)) device.type = "wearable"
    else if (TV.test(ua)) device.type = "tv"
    else if (/\bTablet\b|Kindle|Silk\/|PlayBook/.test(ua) || (os.name === "Android" && !/\bMobile\b/.test(ua)))
      device.type = "tablet"
    else if (/\bMobile\b|Windows Phone|BlackBerry|Opera Mini/.test(ua)) device.type = "mobile"
    else if (os.name === "Windows" || os.name === "macOS" || os.name === "Linux" || os.name === "ChromeOS")
      device.type = "desktop"
  }
  if (device.type === "tv" && !device.vendor) {
    const vendor = /Tizen/.test(ua)
      ? "Samsung"
      : /Web0S/.test(ua)
        ? "LG"
        : /Roku/.test(ua)
          ? "Roku"
          : /AppleTV/.test(ua)
            ? "Apple"
            : /BRAVIA/.test(ua)
              ? "Sony"
              : /\bAFT/.test(ua)
                ? "Amazon"
                : undefined
    if (vendor) device.vendor = vendor
  }
  return device
}

function cpuOf(ua: string): UserAgentCpu {
  if (/\b(?:aarch64|arm64|ARM64)\b/.test(ua)) return { architecture: "arm64" }
  if (/\b(?:x86_64|x64|Win64|WOW64|amd64|AMD64)\b/.test(ua)) return { architecture: "amd64" }
  if (/\barm(?:v\d\w*|hf)?\b/i.test(ua)) return { architecture: "arm" }
  if (/\b(?:i[3-6]86|x86)\b/.test(ua)) return { architecture: "ia32" }
  return {}
}

const BRAND_NAMES: Record<string, string> = {
  "Google Chrome": "Chrome",
  "Microsoft Edge": "Edge",
  Yandex: "Yandex",
  "Samsung Internet": "Samsung Internet",
}
const PLATFORM_NAMES: Record<string, string> = { "Chrome OS": "ChromeOS", "Chromium OS": "ChromeOS" }

function withVersion(name: string, version: string, known: UserAgentProduct): UserAgentProduct {
  return { name, version: known.name === name && known.version?.startsWith(`${version}.`) ? known.version : version }
}

function applyHints(parsed: UserAgent, headers: Headers): void {
  const brands = [...(headers.get("sec-ch-ua") ?? "").matchAll(/"((?:[^"\\]|\\.)*)"\s*;\s*v="([^"]*)"/g)]
    .map((match) => ({ name: match[1]!, version: match[2]! }))
    .filter((brand) => !/not.{0,3}a.{0,2}brand/i.test(brand.name))
  const chromium = brands.find((brand) => brand.name === "Chromium")
  const named = brands.find((brand) => brand.name !== "Chromium")
  if (named) parsed.browser = withVersion(BRAND_NAMES[named.name] ?? named.name, named.version, parsed.browser)
  else if (chromium && !parsed.browser.name) parsed.browser = { name: "Chromium", version: chromium.version }
  if (chromium) parsed.engine = withVersion("Blink", chromium.version, parsed.engine)

  const platform = headers.get("sec-ch-ua-platform")?.replace(/^"|"$/g, "")
  if (platform) {
    const name = PLATFORM_NAMES[platform] ?? platform
    parsed.os = parsed.os.name === name ? parsed.os : { name }
  }

  const mobile = headers.get("sec-ch-ua-mobile")?.trim()
  const { device } = parsed
  if (mobile === "?1" && device.type !== "wearable") device.type = "mobile"
  else if (mobile === "?0") {
    if (device.type === "mobile")
      device.type = parsed.os.name === "Android" || parsed.os.name === "iOS" ? "tablet" : "desktop"
    else if (!device.type) device.type = "desktop"
  }
}

const cache = new WeakMap<HamurEvent, UserAgent>()

/**
 * The request's `User-Agent` parsed once per event; `Sec-CH-UA`, `Sec-CH-UA-Mobile` and `Sec-CH-UA-Platform`, when
 * present, win over the string. A part the request does not tell is absent, and `isBot` reads the one bot table.
 */
export function getUserAgent(event: HamurEvent): UserAgent {
  assertStaticRead(event, "the user agent")
  const found = cache.get(event)
  if (found) return found
  const { headers } = event.request
  const ua = headers.get("user-agent") ?? ""
  const os = operatingSystem(ua)
  const parsed: UserAgent = {
    ua,
    isBot: isBotAgent(ua),
    browser: product(ua, BROWSERS),
    engine: engineOf(ua, os),
    os,
    device: deviceOf(ua, os),
    cpu: cpuOf(ua),
  }
  applyHints(parsed, headers)
  cache.set(event, parsed)
  return parsed
}
