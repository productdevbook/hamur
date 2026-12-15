import { afterEach, describe, expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { join } from "node:path"
import type { AppContext } from "hamur/app"
import { consentOf } from "../runtime/consent.ts"
import { checkEntryInput } from "../runtime/input-schema.ts"
import { prepareEntry } from "../runtime/registry.ts"
import { BUILT_IN } from "../build/registry.ts"
import type { ScriptInput, ScriptRegistryEntry } from "../types.ts"
import clarity from "./clarity.ts"
import cloudflareWebAnalytics from "./cloudflare-web-analytics.ts"
import crisp from "./crisp.ts"
import fathomAnalytics from "./fathom-analytics.ts"
import googleAnalytics from "./google-analytics.ts"
import googleMaps from "./google-maps.ts"
import googleRecaptcha from "./google-recaptcha.ts"
import googleTagManager from "./google-tag-manager.ts"
import hotjar from "./hotjar.ts"
import intercom from "./intercom.ts"
import matomoAnalytics from "./matomo-analytics.ts"
import metaPixel from "./meta-pixel.ts"
import plausibleAnalytics from "./plausible-analytics.ts"
import posthog from "./posthog.ts"
import stripe from "./stripe.ts"
import umamiAnalytics from "./umami-analytics.ts"
import vercelAnalytics from "./vercel-analytics.ts"
import vimeoPlayer from "./vimeo-player.ts"
import youtubePlayer from "./youtube-player.ts"
import ahrefsAnalytics from "./ahrefs-analytics.ts"
import bingUet from "./bing-uet.ts"
import blueskyEmbed from "./bluesky-embed.ts"
import calendly from "./calendly.ts"
import databuddy from "./databuddy.ts"
import googleAdsense from "./google-adsense.ts"
import googleSignIn from "./google-sign-in.ts"
import instagramEmbed from "./instagram-embed.ts"
import leaflet from "./leaflet.ts"
import lemonSqueezy from "./lemon-squeezy.ts"
import linkedinInsight from "./linkedin-insight.ts"
import maplibre from "./maplibre.ts"
import mixpanel from "./mixpanel.ts"
import npm from "./npm.ts"
import paypal from "./paypal.ts"
import redditPixel from "./reddit-pixel.ts"
import rybbit from "./rybbit.ts"
import segment from "./segment.ts"
import snapchatPixel from "./snapchat-pixel.ts"
import speedcurve from "./speedcurve.ts"
import tiktokPixel from "./tiktok-pixel.ts"
import tawk from "./tawk.ts"
import usercentrics from "./usercentrics.ts"
import xEmbed from "./x-embed.ts"
import xPixel from "./x-pixel.ts"
import { DiagnosticError } from "hamur/adapter"

type Page = Record<string, any>

const plain = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value, (_, item) =>
      Object.prototype.toString.call(item) === "[object Arguments]" ? Array.from(item as ArrayLike<unknown>) : item,
    ),
  )

/** The checked input's script and the page's globals after `setup`, with every `arguments` push read as an array. */
function run<I>(entry: ScriptRegistryEntry<I>, input: unknown): { script: ScriptInput; page: Page } {
  const value = checkEntryInput(entry, input, `scripts: ${entry.name}`)
  const page: Page = {}
  entry.setup?.(value, page as unknown as Window)
  return { script: entry.script(value), page }
}

const invalid = (entry: ScriptRegistryEntry, input: unknown): string => {
  try {
    checkEntryInput(entry, input, `scripts: ${entry.name}`)
  } catch (error) {
    return error instanceof DiagnosticError ? error.text : (error as Error).message
  }
  throw new Error("the input passed")
}

afterEach(() => {
  for (const name of ["window", "document"]) delete (globalThis as Record<string, unknown>)[name]
})

describe("googleAnalytics", () => {
  test("gtag.js with the id, and the gtag queue with js and config", () => {
    const { script, page } = run(googleAnalytics, { id: "G-ABC123" })
    expect(script).toEqual({ src: "https://www.googletagmanager.com/gtag/js?id=G-ABC123", crossorigin: false })
    expect((plain(page.dataLayer) as unknown[][]).map((call) => call[0])).toEqual(["js", "config"])
    expect(Array.from(page.dataLayer[1])).toEqual(["config", "G-ABC123"])
    expect(Object.prototype.toString.call(page.dataLayer[0])).toBe("[object Arguments]")
    expect(page.dataLayer[0][1]).toBeInstanceOf(Date)
    expect(run(googleAnalytics, { id: "G-ABC123", l: "gaLayer" }).script.src).toBe(
      "https://www.googletagmanager.com/gtag/js?id=G-ABC123&l=gaLayer",
    )
  })

  test("a UA id fails with the schema message", () => {
    expect(invalid(googleAnalytics, { id: "UA-1" })).toBe(
      'scripts: googleAnalytics has an invalid input: id "UA-1" is not a GA4 measurement id (G-XXXXXXXXXX)',
    )
    expect(invalid(googleAnalytics, {})).toBe("scripts: googleAnalytics has an invalid input: id is required")
    expect(invalid(googleAnalytics, { id: "G-A", foo: 1 })).toBe(
      "scripts: googleAnalytics has an invalid input: foo is not an option; use id, l",
    )
    expect(invalid(googleAnalytics, "G-A")).toBe(
      'scripts: googleAnalytics has an invalid input: must be an object (got "G-A")',
    )
  })

  test("the layer name l is an identifier that is not on Object.prototype nor a non-array on window", () => {
    expect(invalid(googleAnalytics, { id: "G-A", l: "a-b" })).toBe(
      'scripts: googleAnalytics has an invalid input: l "a-b" is not a JavaScript identifier',
    )
    expect(invalid(googleAnalytics, { id: "G-A", l: "__proto__" })).toBe(
      'scripts: googleAnalytics has an invalid input: l "__proto__" is already on window and is not an array',
    )
    expect(invalid(googleTagManager, { id: "GTM-A", l: "constructor" })).toBe(
      'scripts: googleTagManager has an invalid input: l "constructor" is already on window and is not an array',
    )
    Object.assign(globalThis, { window: { location: {}, tags: [] } })
    expect(invalid(googleTagManager, { id: "GTM-A", l: "location" })).toBe(
      'scripts: googleTagManager has an invalid input: l "location" is already on window and is not an array',
    )
    expect(checkEntryInput(googleTagManager, { id: "GTM-A", l: "tags" }, "scripts: googleTagManager")).toEqual({
      id: "GTM-A",
      l: "tags",
    })
  })

  test("with a layer other than dataLayer the gtag queue is that layer's own and window.gtag is left alone", () => {
    const { page } = run(googleAnalytics, { id: "G-ABC123", l: "gaLayer" })
    expect(page.gtag).toBeUndefined()
    expect((plain(page.gaLayer) as unknown[][]).map((call) => call[0])).toEqual(["js", "config"])
  })
})

describe("googleTagManager", () => {
  test("gtm.js with the id and the gtm.start event; an environment adds its auth, preview and cookies_win", () => {
    const { script, page } = run(googleTagManager, { id: "GTM-ABC123" })
    expect(script).toEqual({ src: "https://www.googletagmanager.com/gtm.js?id=GTM-ABC123", crossorigin: false })
    expect(page.dataLayer).toEqual([{ "gtm.start": expect.any(Number), event: "gtm.js" }])
    expect(run(googleTagManager, { id: "GTM-ABC123", l: "tags", auth: "a b", preview: "env-2" }).script.src).toBe(
      "https://www.googletagmanager.com/gtm.js?id=GTM-ABC123&l=tags&gtm_auth=a+b&gtm_preview=env-2&gtm_cookies_win=x",
    )
  })

  test("an id without GTM- fails with the schema message", () => {
    expect(invalid(googleTagManager, { id: "G-1" })).toBe(
      'scripts: googleTagManager has an invalid input: id "G-1" is not a container id (GTM-XXXXXXX)',
    )
  })
})

describe("Consent Mode v2 of googleAnalytics and googleTagManager", () => {
  const app = () => ({ asyncData: { hydrating: false }, modulePayload: {} }) as unknown as AppContext
  const denied = {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  }

  for (const entry of [googleAnalytics, googleTagManager] as ScriptRegistryEntry[]) {
    test(`${entry.name}: a consent trigger pushes the default before the tag's setup, and accept({ analytics: true, marketing: false }) pushes the update`, () => {
      const page: Page = {}
      Object.assign(globalThis, { window: page, document: {} })
      const context = app()
      const consent = consentOf(context)
      const id = entry === googleAnalytics ? "G-ABC123" : "GTM-ABC123"
      prepareEntry(context, entry, { id }, { trigger: consent.for("analytics") })
      prepareEntry(context, entry, { id }, { trigger: consent.for("analytics") })
      expect(Array.from(page.dataLayer[0])).toEqual(["consent", "default", denied])
      const before = page.dataLayer.length
      expect(before).toBe(entry === googleAnalytics ? 3 : 2)
      consent.accept({ analytics: true, marketing: false })
      expect(page.dataLayer.length).toBe(before + 1)
      const update = page.dataLayer.at(-1)
      expect(Object.prototype.toString.call(update)).toBe("[object Arguments]")
      expect(Array.from(update)).toEqual([
        "consent",
        "update",
        { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
      ])
      consent.revoke()
      expect(Array.from(page.dataLayer.at(-1))).toEqual(["consent", "update", denied])
    })
  }

  test("without a consent trigger no consent command is pushed; the server runs no setup", () => {
    const page: Page = {}
    Object.assign(globalThis, { window: page, document: {} })
    const prepared = prepareEntry(app(), googleAnalytics, { id: "G-ABC123" })
    expect((plain(page.dataLayer) as unknown[][]).map((call) => call[0])).toEqual(["js", "config"])
    expect(prepared.input).toEqual({
      key: "googleAnalytics",
      src: "https://www.googletagmanager.com/gtag/js?id=G-ABC123",
      crossorigin: false,
    })
    expect(prepared.options.trigger).toBe("client")
    delete (globalThis as Record<string, unknown>).document
    const server: Page = {}
    Object.assign(globalThis, { window: server })
    prepareEntry(app(), googleAnalytics, { id: "G-ABC123" })
    expect(server.dataLayer).toBeUndefined()
    expect(() => prepareEntry(app(), googleAnalytics, { id: "UA-1" })).toThrow(
      'scripts: googleAnalytics has an invalid input: id "UA-1" is not a GA4 measurement id (G-XXXXXXXXXX)',
    )
  })
})

describe("analytics", () => {
  test("plausibleAnalytics: data-domain, the extensions in the file name, a self-hosted apiHost, and the plausible queue", () => {
    const { script, page } = run(plausibleAnalytics, { domain: "example.com" })
    expect(script).toEqual({
      src: "https://plausible.io/js/script.js",
      defer: true,
      crossorigin: false,
      "data-domain": "example.com",
      "data-api": "https://plausible.io/api/event",
    })
    page.plausible("signup", { props: { plan: "pro" } })
    expect(plain(page.plausible.q)).toEqual([["signup", { props: { plan: "pro" } }]])
    expect(
      run(plausibleAnalytics, {
        domain: "example.com",
        extensions: ["hash", "outbound-links"],
        apiHost: "https://stats.example.com/",
      }).script.src,
    ).toBe("https://stats.example.com/js/script.hash.outbound-links.js")
    expect(invalid(plausibleAnalytics, {})).toBe("scripts: plausibleAnalytics has an invalid input: domain is required")
  })

  test("umamiAnalytics: data-website-id and data-domains on the cloud or a hostUrl", () => {
    const websiteId = "94db1cb1-74f4-4a40-ad6c-962362670409"
    expect(run(umamiAnalytics, { websiteId }).script).toEqual({
      src: "https://cloud.umami.is/script.js",
      defer: true,
      crossorigin: false,
      "data-website-id": websiteId,
      "data-host-url": "https://cloud.umami.is",
    })
    expect(
      run(umamiAnalytics, { websiteId, hostUrl: "https://umami.example.com", domains: ["a.com", "b.com"] }).script,
    ).toEqual({
      src: "https://umami.example.com/script.js",
      defer: true,
      crossorigin: false,
      "data-website-id": websiteId,
      "data-host-url": "https://umami.example.com",
      "data-domains": "a.com,b.com",
    })
    expect(invalid(umamiAnalytics, { websiteId: "abc" })).toBe(
      'scripts: umamiAnalytics has an invalid input: websiteId "abc" is not a website id (a UUID)',
    )
  })

  test("fathomAnalytics: data-site, data-spa and data-honor-dnt", () => {
    expect(run(fathomAnalytics, { site: "ABCDEFGH", spa: "auto", honorDNT: true }).script).toEqual({
      src: "https://cdn.usefathom.com/script.js",
      defer: true,
      crossorigin: false,
      "data-site": "ABCDEFGH",
      "data-spa": "auto",
      "data-honor-dnt": "true",
    })
    expect(invalid(fathomAnalytics, { site: "A", spa: true })).toBe(
      'scripts: fathomAnalytics has an invalid input: spa true is not "auto", "history" or "hash"',
    )
  })

  test("cloudflareWebAnalytics: the beacon with data-cf-beacon", () => {
    expect(run(cloudflareWebAnalytics, { token: "abc" }).script).toEqual({
      src: "https://static.cloudflareinsights.com/beacon.min.js",
      defer: true,
      crossorigin: false,
      "data-cf-beacon": '{"token":"abc"}',
    })
    expect(run(cloudflareWebAnalytics, { token: "abc", spa: false }).script["data-cf-beacon"]).toBe(
      '{"token":"abc","spa":false}',
    )
    expect(invalid(cloudflareWebAnalytics, { token: "" })).toBe(
      'scripts: cloudflareWebAnalytics has an invalid input: token must be a non-empty string (got "")',
    )
  })

  test("vercelAnalytics: the app's own script, the debug script in development, and the va queue", () => {
    const { script, page } = run(vercelAnalytics, {})
    expect(script).toEqual({ src: "/_vercel/insights/script.js", defer: true })
    page.va("event", { name: "signup" })
    expect(plain(page.vaq)).toEqual([["event", { name: "signup" }]])
    expect(run(vercelAnalytics, { mode: "development", debug: false }).script).toEqual({
      src: "https://va.vercel-scripts.com/v1/script.debug.js",
      defer: true,
      crossorigin: false,
      "data-debug": "false",
    })
    expect(invalid(vercelAnalytics, { mode: "test" })).toBe(
      'scripts: vercelAnalytics has an invalid input: mode "test" is not "auto", "development" or "production"',
    )
  })

  test("posthog: array.js of the region and the init call in posthog._i", () => {
    const { script, page } = run(posthog, {
      apiKey: "phc_1",
      region: "eu",
      config: { person_profiles: "identified_only" },
    })
    expect(script).toEqual({ src: "https://eu-assets.i.posthog.com/static/array.js" })
    expect(page.posthog._i).toEqual([
      ["phc_1", { person_profiles: "identified_only", api_host: "https://eu.i.posthog.com" }, "posthog"],
    ])
    expect(page.posthog.__SV).toBe(1)
    expect(run(posthog, { apiKey: "phc_1" }).script.src).toBe("https://us-assets.i.posthog.com/static/array.js")
    expect(run(posthog, { apiKey: "phc_1", apiHost: "https://ph.example.com" }).script.src).toBe(
      "https://ph.example.com/static/array.js",
    )
    expect(invalid(posthog, { apiKey: "phc_1", region: "asia" })).toBe(
      'scripts: posthog has an invalid input: region "asia" is not "us" or "eu"',
    )
  })

  test("matomoAnalytics: matomo.js of the instance and the _paq commands", () => {
    const { script, page } = run(matomoAnalytics, { matomoUrl: "https://example.matomo.cloud", siteId: 3 })
    expect(script).toEqual({ src: "https://example.matomo.cloud/matomo.js", crossorigin: false })
    expect(page._paq).toEqual([
      ["trackPageView"],
      ["enableLinkTracking"],
      ["setTrackerUrl", "https://example.matomo.cloud/matomo.php"],
      ["setSiteId", "3"],
    ])
    expect(
      run(matomoAnalytics, { matomoUrl: "https://m.test/", siteId: "1", trackerUrl: "https://t.test/p.php" }).page
        ._paq[2],
    ).toEqual(["setTrackerUrl", "https://t.test/p.php"])
    expect(invalid(matomoAnalytics, { matomoUrl: "m.test", siteId: 1 })).toBe(
      'scripts: matomoAnalytics has an invalid input: matomoUrl "m.test" must be an absolute http or https URL',
    )
  })

  test("clarity: the tag of the project and the clarity queue", () => {
    const { script, page } = run(clarity, { id: "abc123xyz" })
    expect(script).toEqual({ src: "https://www.clarity.ms/tag/abc123xyz", crossorigin: false })
    page.clarity("set", "plan", "pro")
    expect(plain(page.clarity.q)).toEqual([["set", "plan", "pro"]])
    expect(invalid(clarity, { id: "a/b" })).toBe(
      'scripts: clarity has an invalid input: id "a/b" is not a Clarity project id',
    )
  })

  test("hotjar: hotjar-<id>.js?sv=<sv>, _hjSettings and the hj queue", () => {
    const { script, page } = run(hotjar, { id: "1234567" })
    expect(script).toEqual({ src: "https://static.hotjar.com/c/hotjar-1234567.js?sv=6", crossorigin: false })
    expect(page._hjSettings).toEqual({ hjid: 1234567, hjsv: 6 })
    page.hj("event", "signup")
    expect(plain(page.hj.q)).toEqual([["event", "signup"]])
    expect(invalid(hotjar, { id: "abc" })).toBe('scripts: hotjar has an invalid input: id "abc" is not a numeric id')
  })

  test("metaPixel: fbevents.js and the fbq queue with init and PageView", () => {
    const { script, page } = run(metaPixel, { id: 1234567890 })
    expect(script).toEqual({ src: "https://connect.facebook.net/en_US/fbevents.js", crossorigin: false })
    expect(plain(page.fbq.queue)).toEqual([
      ["init", "1234567890"],
      ["track", "PageView"],
    ])
    expect(page._fbq).toBe(page.fbq)
    expect(page.fbq.version).toBe("2.0")
    expect(invalid(metaPixel, { id: "x" })).toBe('scripts: metaPixel has an invalid input: id "x" is not a numeric id')
  })
})

describe("widgets, payments and media", () => {
  test("stripe: Stripe.js v3 and no input", () => {
    expect(run(stripe, {})).toEqual({ script: { src: "https://js.stripe.com/v3/", crossorigin: false }, page: {} })
    expect(invalid(stripe, { key: "pk" })).toBe(
      "scripts: stripe has an invalid input: key is not an option; this entry takes none",
    )
  })

  test("intercom: the widget of the app, intercomSettings and the Intercom queue", () => {
    const { script, page } = run(intercom, { appId: "abc123", apiBase: "https://api-iam.eu.intercom.io" })
    expect(script).toEqual({ src: "https://widget.intercom.io/widget/abc123", crossorigin: false })
    expect(page.intercomSettings).toEqual({ api_base: "https://api-iam.eu.intercom.io", app_id: "abc123" })
    page.Intercom("show")
    expect(plain(page.Intercom.q)).toEqual([["show"]])
    expect(intercom.trigger).toBe("manual")
  })

  test("crisp: l.js, $crisp and CRISP_WEBSITE_ID", () => {
    const { script, page } = run(crisp, { id: "7598bf86-9ebb-46bc-8d61-be8929bbf93d" })
    expect(script).toEqual({ src: "https://client.crisp.chat/l.js", crossorigin: false })
    expect(page).toEqual({ $crisp: [], CRISP_WEBSITE_ID: "7598bf86-9ebb-46bc-8d61-be8929bbf93d" })
  })

  test("youtubePlayer and vimeoPlayer: the player APIs, loaded on load()", () => {
    expect(run(youtubePlayer, {})).toEqual({
      script: { src: "https://www.youtube.com/iframe_api", crossorigin: false },
      page: {},
    })
    expect(run(vimeoPlayer, {})).toEqual({
      script: { src: "https://player.vimeo.com/api/player.js", crossorigin: false },
      page: {},
    })
    expect([youtubePlayer.trigger, vimeoPlayer.trigger]).toEqual(["manual", "manual"])
  })

  test("googleMaps: the Maps JavaScript API with loading=async, the libraries, and the page's origin as referrer", () => {
    expect(
      run(googleMaps, { apiKey: "K", libraries: ["places", "marker"], language: "tr", region: "TR" }).script,
    ).toEqual({
      src: "https://maps.googleapis.com/maps/api/js?key=K&loading=async&libraries=places%2Cmarker&language=tr&region=TR",
      crossorigin: false,
      referrerpolicy: "strict-origin-when-cross-origin",
    })
    expect(invalid(googleMaps, {})).toBe("scripts: googleMaps has an invalid input: apiKey is required")
  })

  test("googleRecaptcha: api.js with render=<siteKey> for v3, without it for v2", () => {
    expect(run(googleRecaptcha, { siteKey: "S" }).script).toEqual({
      src: "https://www.google.com/recaptcha/api.js?render=S",
      crossorigin: false,
      referrerpolicy: "strict-origin-when-cross-origin",
    })
    expect(run(googleRecaptcha, { siteKey: "S", version: "v2", hl: "tr" }).script.src).toBe(
      "https://www.google.com/recaptcha/api.js?hl=tr",
    )
    expect(invalid(googleRecaptcha, { siteKey: "S", version: 3 })).toBe(
      'scripts: googleRecaptcha has an invalid input: version 3 is not "v2" or "v3"',
    )
  })
})

describe("remaining analytics and pixels", () => {
  test("ahrefsAnalytics: data-key", () => {
    expect(run(ahrefsAnalytics, { key: "abc+/==" }).script).toEqual({
      src: "https://analytics.ahrefs.com/analytics.js",
      crossorigin: false,
      "data-key": "abc+/==",
    })
    expect(invalid(ahrefsAnalytics, { key: "a b" })).toBe(
      'scripts: ahrefsAnalytics has an invalid input: key "a b" is not an Ahrefs analytics key',
    )
  })

  test("bingUet: bat.js and the uetq queue; once loaded, new UET takes the queue and runs pageLoad", () => {
    const { script, page } = run(bingUet, { id: 1234567 })
    expect(script).toEqual({ src: "https://bat.bing.com/bat.js", crossorigin: false })
    expect(page.uetq).toEqual([])
    Object.assign(globalThis, { window: page })
    expect(bingUet.use({ id: 1234567 })).toBeUndefined()
    class UET {
      calls: unknown[][] = []
      constructor(readonly options: Record<string, unknown>) {}
      push(...args: unknown[]) {
        this.calls.push(args)
      }
    }
    page.UET = UET
    const api = bingUet.use({ id: 1234567 }) as unknown as { uetq: UET }
    expect(api.uetq).toBeInstanceOf(UET)
    expect(api.uetq.options).toEqual({ ti: "1234567", enableAutoSpaTracking: true, q: [] })
    expect(api.uetq.calls).toEqual([["pageLoad"]])
    expect(bingUet.use({ id: 1234567 })?.uetq).toBe(api.uetq)
    expect(invalid(bingUet, { id: "x" })).toBe('scripts: bingUet has an invalid input: id "x" is not a numeric id')
  })

  test("databuddy: data-client-id", () => {
    expect(run(databuddy, { clientId: "a1b2-c3" }).script).toEqual({
      src: "https://cdn.databuddy.cc/databuddy.js",
      crossorigin: false,
      "data-client-id": "a1b2-c3",
    })
    expect(invalid(databuddy, { clientId: "a b" })).toBe(
      'scripts: databuddy has an invalid input: clientId "a b" is not a Databuddy client id',
    )
  })

  test("linkedinInsight: the partner ids and the lintrk queue", () => {
    const { script, page } = run(linkedinInsight, { id: 12345 })
    expect(script).toEqual({ src: "https://snap.licdn.com/li.lms-analytics/insight.min.js", crossorigin: false })
    expect(page._linkedin_partner_id).toBe("12345")
    expect(page._linkedin_data_partner_ids).toEqual(["12345"])
    page.lintrk("track", { conversion_id: 1 })
    expect(page.lintrk.q).toEqual([["track", { conversion_id: 1 }]])
    expect(invalid(linkedinInsight, { id: "x" })).toBe(
      'scripts: linkedinInsight has an invalid input: id "x" is not a numeric id',
    )
  })

  test("mixpanel: the library of the CDN and the init call in mixpanel._i", () => {
    const token = "0123456789abcdef0123456789abcdef"
    const { script, page } = run(mixpanel, { token })
    expect(script).toEqual({ src: "https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js", crossorigin: false })
    expect(page.mixpanel._i).toEqual([[token, {}, "mixpanel"]])
    expect(page.mixpanel.__SV).toBe(1.2)
    expect(run(mixpanel, { token, apiHost: "https://api-eu.mixpanel.com/" }).page.mixpanel._i).toEqual([
      [token, { api_host: "https://api-eu.mixpanel.com" }, "mixpanel"],
    ])
    expect(invalid(mixpanel, { token: "abc" })).toBe(
      'scripts: mixpanel has an invalid input: token "abc" is not a project token (32 hexadecimal characters)',
    )
  })

  test("redditPixel: pixel.js and the rdt queue with init and PageVisit", () => {
    const { script, page } = run(redditPixel, { id: "a2_abc123" })
    expect(script).toEqual({ src: "https://www.redditstatic.com/ads/pixel.js", crossorigin: false })
    expect(plain(page.rdt.callQueue)).toEqual([
      ["init", "a2_abc123"],
      ["track", "PageVisit"],
    ])
    expect(invalid(redditPixel, { id: "abc" })).toBe(
      'scripts: redditPixel has an invalid input: id "abc" is not a pixel id (a2_…)',
    )
  })

  test("rybbit: data-site-id on the cloud or a host", () => {
    expect(run(rybbit, { siteId: 42 }).script).toEqual({
      src: "https://app.rybbit.io/api/script.js",
      defer: true,
      crossorigin: false,
      "data-site-id": "42",
    })
    expect(run(rybbit, { siteId: "ab-1", host: "https://r.example.com/" }).script.src).toBe(
      "https://r.example.com/api/script.js",
    )
    expect(invalid(rybbit, { siteId: "a b" })).toBe(
      'scripts: rybbit has an invalid input: siteId "a b" is not a site id',
    )
  })

  test("segment: analytics.min.js of the write key and the queue with a page call", () => {
    const { script, page } = run(segment, { writeKey: "AbC123xyz" })
    expect(script).toEqual({
      src: "https://cdn.segment.com/analytics.js/v1/AbC123xyz/analytics.min.js",
      crossorigin: false,
    })
    expect(Array.from(page.analytics)).toEqual([["page"]])
    expect(page.analytics._writeKey).toBe("AbC123xyz")
    expect(invalid(segment, { writeKey: "a/b" })).toBe(
      'scripts: segment has an invalid input: writeKey "a/b" is not a write key',
    )
  })

  test("snapchatPixel: scevent.min.js and the snaptr queue with init and PAGE_VIEW", () => {
    const id = "12345678-1234-1234-1234-123456789abc"
    const { script, page } = run(snapchatPixel, { id })
    expect(script).toEqual({ src: "https://sc-static.net/scevent.min.js", crossorigin: false })
    expect(plain(page.snaptr.queue)).toEqual([
      ["init", id],
      ["track", "PAGE_VIEW"],
    ])
    expect(invalid(snapchatPixel, { id: "x" })).toBe(
      'scripts: snapchatPixel has an invalid input: id "x" is not a pixel id (a UUID)',
    )
  })

  test("speedcurve: lux.js with the account id and the LUX object", () => {
    const { script, page } = run(speedcurve, { id: 12345 })
    expect(script).toEqual({ src: "https://cdn.speedcurve.com/js/lux.js?id=12345", defer: true, crossorigin: false })
    expect(page.LUX).toEqual({})
    expect(invalid(speedcurve, { id: "x" })).toBe(
      'scripts: speedcurve has an invalid input: id "x" is not a numeric id',
    )
  })

  test("tiktokPixel: events.js with sdkid and lib, and the ttq queue with a page call", () => {
    const id = "C1ABCDEF2GHIJKL3MNOP"
    const { script, page } = run(tiktokPixel, { id })
    expect(script).toEqual({
      src: `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${id}&lib=ttq`,
      crossorigin: false,
    })
    expect(page.TiktokAnalyticsObject).toBe("ttq")
    expect(page.ttq._i[id]._u).toBe("https://analytics.tiktok.com/i18n/pixel/events.js")
    page.ttq.track("ViewContent")
    expect(Array.from(page.ttq)).toEqual([["page"], ["track", "ViewContent"]])
    expect(invalid(tiktokPixel, { id: "a-b" })).toBe(
      'scripts: tiktokPixel has an invalid input: id "a-b" is not a pixel code',
    )
  })

  test("xPixel: uwt.js and the twq queue with config", () => {
    const { script, page } = run(xPixel, { id: "o1abc" })
    expect(script).toEqual({ src: "https://static.ads-twitter.com/uwt.js", crossorigin: false })
    expect(page.twq.version).toBe("1.1")
    expect(plain(page.twq.queue)).toEqual([["config", "o1abc"]])
    expect(invalid(xPixel, { id: "a" })).toBe('scripts: xPixel has an invalid input: id "a" is not a pixel id')
  })

  test("usercentrics: the CMP loader with data-settings-id", () => {
    expect(run(usercentrics, { id: "AbCd1234" }).script).toEqual({
      src: "https://web.cmp.usercentrics.eu/ui/loader.js",
      crossorigin: false,
      "data-settings-id": "AbCd1234",
    })
    expect(invalid(usercentrics, { id: "a b" })).toBe(
      'scripts: usercentrics has an invalid input: id "a b" is not a settings id',
    )
  })
})

describe("remaining widgets, embeds and libraries", () => {
  test("the embeds take no input and load on load()", () => {
    expect(run(blueskyEmbed, {})).toEqual({
      script: { src: "https://embed.bsky.app/static/embed.js", crossorigin: false },
      page: {},
    })
    expect(run(instagramEmbed, {})).toEqual({
      script: { src: "https://www.instagram.com/embed.js", crossorigin: false },
      page: {},
    })
    expect(run(calendly, {})).toEqual({
      script: { src: "https://assets.calendly.com/assets/external/widget.js", crossorigin: false },
      page: {},
    })
    expect(invalid(blueskyEmbed, { a: 1 })).toBe(
      "scripts: blueskyEmbed has an invalid input: a is not an option; this entry takes none",
    )
  })

  test("xEmbed: widgets.js and the twttr.ready queue", () => {
    const { script, page } = run(xEmbed, {})
    expect(script).toEqual({ src: "https://platform.twitter.com/widgets.js", crossorigin: false })
    const callback = () => {}
    page.twttr.ready(callback)
    expect(page.twttr._e).toEqual([callback])
    Object.assign(globalThis, { window: page })
    expect(xEmbed.use({})).toBeUndefined()
    page.twttr.widgets = { load() {} }
    expect(xEmbed.use({})?.twttr).toBe(page.twttr)
  })

  test("lemonSqueezy: lemon.js; once loaded, createLemonSqueezy runs once", () => {
    expect(run(lemonSqueezy, {})).toEqual({
      script: { src: "https://assets.lemonsqueezy.com/lemon.js", defer: true, crossorigin: false },
      page: {},
    })
    let calls = 0
    const page: Page = {
      createLemonSqueezy() {
        calls += 1
        page.LemonSqueezy = { Url: {} }
      },
    }
    Object.assign(globalThis, { window: page })
    expect(lemonSqueezy.use({})?.LemonSqueezy).toBe(page.LemonSqueezy)
    lemonSqueezy.use({})
    expect(calls).toBe(1)
    expect(lemonSqueezy.trigger).toBe("manual")
  })

  test("googleAdsense: adsbygoogle.js with the publisher id and the adsbygoogle queue", () => {
    const { script, page } = run(googleAdsense, { client: "ca-pub-1234567890123456" })
    expect(script).toEqual({
      src: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456",
    })
    expect(page.adsbygoogle).toEqual([])
    expect(invalid(googleAdsense, { client: "x" })).toBe(
      'scripts: googleAdsense has an invalid input: client "x" is not a publisher id (ca-pub-0000000000000000)',
    )
  })

  test("googleSignIn: gsi/client; accounts.id.initialize gets the client id unless the call sets one", () => {
    const clientId = "123-abc.apps.googleusercontent.com"
    expect(run(googleSignIn, { clientId }).script).toEqual({
      src: "https://accounts.google.com/gsi/client",
      defer: true,
      crossorigin: false,
    })
    const calls: unknown[] = []
    const page: Page = {
      google: { accounts: { id: { initialize: (config: unknown) => calls.push(config), cancel: () => "cancelled" } } },
    }
    Object.assign(globalThis, { window: page })
    const api = googleSignIn.use({ clientId })!
    api.google.accounts.id.initialize({ callback: () => {} })
    api.google.accounts.id.initialize({ client_id: "other" })
    expect(calls).toEqual([{ client_id: clientId, callback: expect.any(Function) }, { client_id: "other" }])
    expect((api.google.accounts.id.cancel as unknown as () => string)()).toBe("cancelled")
    expect(invalid(googleSignIn, { clientId: "abc" })).toBe(
      'scripts: googleSignIn has an invalid input: clientId "abc" is not a Google OAuth client id (….apps.googleusercontent.com)',
    )
  })

  test("leaflet and maplibre: a release from unpkg, validated", () => {
    expect(run(leaflet, {}).script).toEqual({
      src: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
      crossorigin: false,
    })
    expect(run(leaflet, { version: "1.8.0" }).script.src).toBe("https://unpkg.com/leaflet@1.8.0/dist/leaflet.js")
    expect(run(maplibre, {}).script).toEqual({
      src: "https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.js",
      crossorigin: false,
    })
    expect(invalid(leaflet, { version: "1.9.4/../x" })).toBe(
      'scripts: leaflet has an invalid input: version "1.9.4/../x" is not a release (1.9.4)',
    )
    expect(invalid(maplibre, { version: "latest" })).toBe(
      'scripts: maplibre has an invalid input: version "latest" is not a release (5.6.0)',
    )
  })

  test("paypal: sdk/js with client-id, currency and components", () => {
    expect(run(paypal, { clientId: "AbCdEf1234567890" }).script).toEqual({
      src: "https://www.paypal.com/sdk/js?client-id=AbCdEf1234567890",
      crossorigin: false,
    })
    expect(
      run(paypal, { clientId: "AbCdEf1234567890", currency: "EUR", components: ["buttons", "marks"] }).script.src,
    ).toBe("https://www.paypal.com/sdk/js?client-id=AbCdEf1234567890&currency=EUR&components=buttons%2Cmarks")
    expect(invalid(paypal, { clientId: "x" })).toBe(
      'scripts: paypal has an invalid input: clientId "x" is not a PayPal client id',
    )
    expect(invalid(paypal, { clientId: "AbCdEf1234567890", currency: "eur" })).toBe(
      'scripts: paypal has an invalid input: currency "eur" is not a currency code (USD)',
    )
    expect(invalid(paypal, { clientId: "AbCdEf1234567890", components: ["Buttons&x=1"] })).toBe(
      'scripts: paypal has an invalid input: components ["Buttons&x=1"] holds a name that is not a component (buttons, marks, messages)',
    )
  })

  test("tawk: embed.tawk.to of the property and widget, Tawk_API and Tawk_LoadStart", () => {
    const { script, page } = run(tawk, { propertyId: "abc123", widgetId: "default" })
    expect(script).toEqual({ src: "https://embed.tawk.to/abc123/default", crossorigin: false })
    expect(page.Tawk_API).toEqual({})
    expect(page.Tawk_LoadStart).toBeInstanceOf(Date)
    expect(invalid(tawk, { propertyId: "a/b", widgetId: "default" })).toBe(
      'scripts: tawk has an invalid input: propertyId "a/b" is not a property id',
    )
    expect(invalid(tawk, { propertyId: "abc" })).toBe("scripts: tawk has an invalid input: widgetId is required")
  })

  test("npm: a file of a package from jsDelivr, unpkg or cdnjs", () => {
    expect(run(npm, { packageName: "lodash" }).script).toEqual({
      src: "https://cdn.jsdelivr.net/npm/lodash@latest",
      crossorigin: false,
    })
    expect(run(npm, { packageName: "@scope/pkg", version: "1.2.3", file: "dist/a.min.js" }).script.src).toBe(
      "https://cdn.jsdelivr.net/npm/@scope/pkg@1.2.3/dist/a.min.js",
    )
    expect(
      run(npm, { packageName: "lodash", version: "4.17.21", file: "lodash.min.js", registry: "unpkg" }).script.src,
    ).toBe("https://unpkg.com/lodash@4.17.21/lodash.min.js")
    expect(
      run(npm, { packageName: "lodash.js", version: "4.17.21", file: "lodash.min.js", registry: "cdnjs" }).script.src,
    ).toBe("https://cdnjs.cloudflare.com/ajax/libs/lodash.js/4.17.21/lodash.min.js")
    expect(() => run(npm, { packageName: "lodash", registry: "cdnjs" })).toThrow(
      'scripts: npm needs version and file with registry "cdnjs"',
    )
    expect(() => run(npm, { packageName: "lodash", registry: "cdnjs" })).toThrow(
      expect.objectContaining({ code: "HAMUR_E6326" }),
    )
    expect(invalid(npm, { packageName: "a b/../c" })).toBe(
      'scripts: npm has an invalid input: packageName "a b/../c" is not an npm package name',
    )
    expect(invalid(npm, { packageName: "a", file: "../x" })).toBe(
      'scripts: npm has an invalid input: file "../x" is not a file path inside the package',
    )
    expect(invalid(npm, { packageName: "a", registry: "bun" })).toBe(
      'scripts: npm has an invalid input: registry "bun" is not "jsdelivr", "unpkg" or "cdnjs"',
    )
  })

  test("usercentrics, databuddy and the pixels load on the client; the widgets and embeds on load()", () => {
    const triggers = (entries: ScriptRegistryEntry[]) => entries.map((entry) => entry.trigger)
    expect(
      triggers([
        ahrefsAnalytics,
        bingUet,
        databuddy,
        googleAdsense,
        linkedinInsight,
        mixpanel,
        npm,
        redditPixel,
        rybbit,
        segment,
        snapchatPixel,
        speedcurve,
        tiktokPixel,
        usercentrics,
        xPixel,
      ]).every((trigger) => trigger === "client"),
    ).toBe(true)
    expect(
      triggers([
        blueskyEmbed,
        calendly,
        googleSignIn,
        instagramEmbed,
        leaflet,
        lemonSqueezy,
        maplibre,
        paypal,
        tawk,
        xEmbed,
      ]).every((trigger) => trigger === "manual"),
    ).toBe(true)
  })
})

test("every file of src/registry is a built-in entry", async () => {
  const files = readdirSync(import.meta.dir).filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  expect(files).toHaveLength(BUILT_IN.length)
  for (const file of files) {
    const entry = ((await import(join(import.meta.dir, file))) as { default: ScriptRegistryEntry }).default
    expect(BUILT_IN).toContain(entry)
  }
})

test("an entry whose schema answers with a Promise throws HAMUR_E6318, and a bad input HAMUR_E6319", () => {
  const asynchronous = {
    schema: { "~standard": { version: 1, vendor: "test", validate: async () => ({ value: {} }) } },
  }
  expect(() => checkEntryInput(asynchronous as never, {}, "scripts: x")).toThrow(
    expect.objectContaining({ code: "HAMUR_E6318" }),
  )
  expect(() => checkEntryInput(googleAnalytics, {}, "scripts: googleAnalytics")).toThrow(
    expect.objectContaining({ code: "HAMUR_E6319" }),
  )
})
