import type { StandardSchemaV1 } from "hamur/server"

/** Where a script is in its life; one value for every caller of its key. */
export type ScriptStatus = "awaitingLoad" | "loading" | "loaded" | "error" | "removed"

/** When the tag is added: after hydration and the first idle callback, in the SSR head, on `load()`, or when the promise resolves. */
export type ScriptTrigger = "client" | "server" | "manual" | Promise<unknown>

/** The script and its attributes; `key` (default `src`) names the one instance of the session. */
export interface ScriptInput {
  /** An absolute http(s) URL or a path starting with "/". */
  src: string
  /** Default `true`. */
  async?: boolean
  defer?: boolean
  type?: string
  nomodule?: boolean
  integrity?: string
  /** Default `"anonymous"` for a cross-origin `src`; `false` writes none. */
  crossorigin?: "anonymous" | "use-credentials" | false
  /** Default `"no-referrer"` for a cross-origin `src`. */
  referrerpolicy?: ReferrerPolicy
  key?: string
  /** Written on the tag as given: `"data-domain": "example.com"`. `data-hamur-script` is the module's own. */
  [data: `data-${string}`]: string
}

/** The connection a `<link>` opens ahead of the script. */
export type WarmupStrategy = "preload" | "preconnect" | "dns-prefetch"

export interface UseScriptOptions<T = unknown> {
  /** Default `"client"`. */
  trigger?: ScriptTrigger
  /** The SDK once loaded, e.g. `() => window.gtag`; what `load()` resolves to and `onLoaded` gets. */
  use?: () => T | undefined
  /** Default `"preload"` for the `"client"` trigger, `false` for the others. */
  warmupStrategy?: false | WarmupStrategy
}

/** What `useScript` returns besides `status`; the callbacks are this caller's, the script is everyone's. */
export interface ScriptActions<T = unknown> {
  /** Adds the tag now; resolves to `use()`'s value once loaded, rejects with the load error. */
  load(): Promise<T | undefined>
  /** Removes the tag for every caller; `status` becomes `"removed"`. `false` when there was no tag. */
  remove(): boolean
  /** `remove()`, then `load()`: a loaded script runs again. While `loading` it is `load()`, so the file runs once. */
  reload(): Promise<T | undefined>
  /** Called at once when already loaded, and on each later load; returns its remover. */
  onLoaded(callback: (value: T | undefined) => void): () => void
  /** Called at once when the script already failed, and on each later failure; returns its remover. */
  onError(callback: (error: Error) => void): () => void
  /** Adds the `<link>` of `strategy` to `document.head` once per strategy; a no-op on the server. */
  warmup(strategy: WarmupStrategy): void
  /** Drops this caller's callbacks, never the script; the adapter calls it when the component unmounts. */
  dispose(): void
}

/** `useScript`'s result: `status` is the library's reactive form of `ScriptStatus`. */
export type UseScript<T, S> = ScriptActions<T> & {
  readonly status: S
  /** Calls made before the script loads are queued and replayed in order after it; no-ops on the server. */
  readonly proxy: T
}

/** The props of `Script`: `useScript` with its callbacks tied to the component. */
export interface ScriptProps<T = unknown> extends Omit<ScriptInput, "src"> {
  src: string
  trigger?: ScriptTrigger
  /** On the load event this mount saw. */
  onLoad?: (value: T | undefined) => void
  /** On every mount once the script is loaded, also when it already was (a page that comes back). */
  onReady?: (value: T | undefined) => void
  onError?: (error: Error) => void
}

/** The `scripts` config key. */
export interface ScriptsOptions {
  /** Registry scripts loaded on every page: the entry's input, or `[input, { trigger }]`. */
  registry?: ScriptsRegistryOptions
  /** Scripts loaded on every page by name: a URL, or `[input, { trigger }]`. */
  globals?: ScriptsGlobalsOptions
  /** The defaults of every `useScript`; a call's own option wins. */
  defaultScriptOptions?: ScriptDefaultOptions
  /** Files the build downloads and serves from the app's origin: an https URL, or the name of a configured registry entry that allows it. Default `[]`. */
  bundle?: string[]
  /** A failed download keeps the remote URL and logs, instead of failing the build. Default `false`. */
  bundleFallback?: boolean
  /** The collection proxy's flags for every entry; a flag given here replaces the entry's default, and `[input, { privacy }]` of `registry` replaces this. */
  privacy?: PrivacyFlags
  /** Logs each status change in `hamur dev`. Default `false`. */
  debug?: boolean
}

/** One row of `#hamur/scripts/bundled`, the first-party copy of a remote URL; `crossorigin` only when it is served from `app.cdnURL`. */
export interface BundledScript {
  src: string
  integrity: string
  crossorigin?: "anonymous" | "use-credentials"
  /** The `rewrite` pairs of a proxied entry, applied to the start of each `data-*` value the script is given (Plausible's `data-api`). */
  rewrite?: Array<[string, string]>
}

/** What the collection proxy reduces before a request reaches the vendor; a flag left out is off. */
export interface PrivacyFlags {
  /** The client address as IPv4 /24 or IPv6 /48 in `x-forwarded-for`, and in the parameters `params.ip` names. */
  ip?: boolean
  /** `user-agent` as the browser's family and major version (`Chrome/128`); the parameters `params.userAgent` names are removed. */
  userAgent?: boolean
  /** `accept-language` and the parameters `params.language` names as their primary tag (`en`). */
  language?: boolean
  /** Numbers in the parameters `params.screen` names rounded to hundreds (`1920x1080` → `1900x1100`). */
  screen?: boolean
  /** A minute offset in the parameters `params.timezone` names rounded to the hour; a zone name is removed. */
  timezone?: boolean
  /** The parameters `params.hardware` names are removed. */
  hardware?: boolean
}

/** A registry entry's collection proxy, served at `/_hamur/scripts/p/<vendor>/**`. */
export interface ScriptProxy {
  /** The route segment: `ga`. */
  vendor: string
  /** The vendor's collection origins; every request goes to the first, and the others are rewritten to the route too when `rewrite` is not given. */
  upstream: string[]
  /** The default tier. */
  privacy: PrivacyFlags
  /** Query and body parameters each flag reduces; a body is JSON (a dotted path reaches into objects, an array's items each) or lines of `a=1&b=2`. */
  params: Partial<Record<keyof PrivacyFlags, string[]>>
  /** Text replaced in the bundled file before its SHA-384: `["https://www.google-analytics.com", "/_hamur/scripts/p/ga"]`. Default: each `upstream` to the route. */
  rewrite?: Array<[string, string]>
}

/** `scripts.globals`; each lands in `runtimeConfig.public.scripts.globals.<name>` as `{ src, … }`. */
export type ScriptsGlobalsOptions = Record<
  string,
  string | [input: string | ScriptInput, options?: { trigger?: ScriptConfigTrigger }]
>

/** `scripts.defaultScriptOptions`. */
export interface ScriptDefaultOptions {
  trigger?: ScriptConfigTrigger
  warmupStrategy?: false | WarmupStrategy
  crossorigin?: "anonymous" | "use-credentials" | false
}

/** The SDK type of each script `useScripts()` returns, by its `scripts.globals` or `scripts.registry` name; `.hamur/types/scripts.d.ts` fills it from the config. */
export interface HamurScripts {}

/** What `useScripts()` returns; a name is missing when its environment variable dropped it. */
export type UseScripts<S> = { readonly [Name in keyof HamurScripts]?: UseScript<HamurScripts[Name], S> }

/** The trigger a config entry may name; a promise is not data. */
export type ScriptConfigTrigger = "client" | "server" | "manual"

/** The input of each built-in registry entry by its config key. */
export interface ScriptRegistryInputs {
  googleAnalytics: import("./registry/google-analytics.ts").GoogleAnalyticsInput
  googleTagManager: import("./registry/google-tag-manager.ts").GoogleTagManagerInput
  plausibleAnalytics: import("./registry/plausible-analytics.ts").PlausibleAnalyticsInput
  umamiAnalytics: import("./registry/umami-analytics.ts").UmamiAnalyticsInput
  fathomAnalytics: import("./registry/fathom-analytics.ts").FathomAnalyticsInput
  cloudflareWebAnalytics: import("./registry/cloudflare-web-analytics.ts").CloudflareWebAnalyticsInput
  vercelAnalytics: import("./registry/vercel-analytics.ts").VercelAnalyticsInput
  posthog: import("./registry/posthog.ts").PosthogInput
  matomoAnalytics: import("./registry/matomo-analytics.ts").MatomoAnalyticsInput
  clarity: import("./registry/clarity.ts").ClarityInput
  hotjar: import("./registry/hotjar.ts").HotjarInput
  metaPixel: import("./registry/meta-pixel.ts").MetaPixelInput
  stripe: import("./registry/stripe.ts").StripeInput
  intercom: import("./registry/intercom.ts").IntercomInput
  crisp: import("./registry/crisp.ts").CrispInput
  youtubePlayer: import("./registry/youtube-player.ts").YoutubePlayerInput
  vimeoPlayer: import("./registry/vimeo-player.ts").VimeoPlayerInput
  googleMaps: import("./registry/google-maps.ts").GoogleMapsInput
  googleRecaptcha: import("./registry/google-recaptcha.ts").GoogleRecaptchaInput
  ahrefsAnalytics: import("./registry/ahrefs-analytics.ts").AhrefsAnalyticsInput
  bingUet: import("./registry/bing-uet.ts").BingUetInput
  blueskyEmbed: import("./registry/bluesky-embed.ts").BlueskyEmbedInput
  calendly: import("./registry/calendly.ts").CalendlyInput
  databuddy: import("./registry/databuddy.ts").DatabuddyInput
  googleAdsense: import("./registry/google-adsense.ts").GoogleAdsenseInput
  googleSignIn: import("./registry/google-sign-in.ts").GoogleSignInInput
  instagramEmbed: import("./registry/instagram-embed.ts").InstagramEmbedInput
  leaflet: import("./registry/leaflet.ts").LeafletInput
  lemonSqueezy: import("./registry/lemon-squeezy.ts").LemonSqueezyInput
  linkedinInsight: import("./registry/linkedin-insight.ts").LinkedinInsightInput
  maplibre: import("./registry/maplibre.ts").MaplibreInput
  mixpanel: import("./registry/mixpanel.ts").MixpanelInput
  npm: import("./registry/npm.ts").NpmInput
  paypal: import("./registry/paypal.ts").PaypalInput
  redditPixel: import("./registry/reddit-pixel.ts").RedditPixelInput
  rybbit: import("./registry/rybbit.ts").RybbitInput
  segment: import("./registry/segment.ts").SegmentInput
  snapchatPixel: import("./registry/snapchat-pixel.ts").SnapchatPixelInput
  speedcurve: import("./registry/speedcurve.ts").SpeedcurveInput
  tiktokPixel: import("./registry/tiktok-pixel.ts").TiktokPixelInput
  tawk: import("./registry/tawk.ts").TawkInput
  usercentrics: import("./registry/usercentrics.ts").UsercentricsInput
  xEmbed: import("./registry/x-embed.ts").XEmbedInput
  xPixel: import("./registry/x-pixel.ts").XPixelInput
}

/** The SDK type of each built-in registry entry by its config key. */
export interface ScriptRegistryApis {
  googleAnalytics: import("./registry/google-analytics.ts").GoogleAnalyticsApi
  googleTagManager: import("./registry/google-tag-manager.ts").GoogleTagManagerApi
  plausibleAnalytics: import("./registry/plausible-analytics.ts").PlausibleAnalyticsApi
  umamiAnalytics: import("./registry/umami-analytics.ts").UmamiAnalyticsApi
  fathomAnalytics: import("./registry/fathom-analytics.ts").FathomAnalyticsApi
  cloudflareWebAnalytics: import("./registry/cloudflare-web-analytics.ts").CloudflareWebAnalyticsApi
  vercelAnalytics: import("./registry/vercel-analytics.ts").VercelAnalyticsApi
  posthog: import("./registry/posthog.ts").PosthogApi
  matomoAnalytics: import("./registry/matomo-analytics.ts").MatomoAnalyticsApi
  clarity: import("./registry/clarity.ts").ClarityApi
  hotjar: import("./registry/hotjar.ts").HotjarApi
  metaPixel: import("./registry/meta-pixel.ts").MetaPixelApi
  stripe: import("./registry/stripe.ts").StripeApi
  intercom: import("./registry/intercom.ts").IntercomApi
  crisp: import("./registry/crisp.ts").CrispApi
  youtubePlayer: import("./registry/youtube-player.ts").YoutubePlayerApi
  vimeoPlayer: import("./registry/vimeo-player.ts").VimeoPlayerApi
  googleMaps: import("./registry/google-maps.ts").GoogleMapsApi
  googleRecaptcha: import("./registry/google-recaptcha.ts").GoogleRecaptchaApi
  ahrefsAnalytics: import("./registry/ahrefs-analytics.ts").AhrefsAnalyticsApi
  bingUet: import("./registry/bing-uet.ts").BingUetApi
  blueskyEmbed: import("./registry/bluesky-embed.ts").BlueskyEmbedApi
  calendly: import("./registry/calendly.ts").CalendlyApi
  databuddy: import("./registry/databuddy.ts").DatabuddyApi
  googleAdsense: import("./registry/google-adsense.ts").GoogleAdsenseApi
  googleSignIn: import("./registry/google-sign-in.ts").GoogleSignInApi
  instagramEmbed: import("./registry/instagram-embed.ts").InstagramEmbedApi
  leaflet: import("./registry/leaflet.ts").LeafletApi
  lemonSqueezy: import("./registry/lemon-squeezy.ts").LemonSqueezyApi
  linkedinInsight: import("./registry/linkedin-insight.ts").LinkedinInsightApi
  maplibre: import("./registry/maplibre.ts").MaplibreApi
  mixpanel: import("./registry/mixpanel.ts").MixpanelApi
  npm: import("./registry/npm.ts").NpmApi
  paypal: import("./registry/paypal.ts").PaypalApi
  redditPixel: import("./registry/reddit-pixel.ts").RedditPixelApi
  rybbit: import("./registry/rybbit.ts").RybbitApi
  segment: import("./registry/segment.ts").SegmentApi
  snapchatPixel: import("./registry/snapchat-pixel.ts").SnapchatPixelApi
  speedcurve: import("./registry/speedcurve.ts").SpeedcurveApi
  tiktokPixel: import("./registry/tiktok-pixel.ts").TiktokPixelApi
  tawk: import("./registry/tawk.ts").TawkApi
  usercentrics: import("./registry/usercentrics.ts").UsercentricsApi
  xEmbed: import("./registry/x-embed.ts").XEmbedApi
  xPixel: import("./registry/x-pixel.ts").XPixelApi
}

/** `scripts.registry`; each value lands in `runtimeConfig.public.scripts.registry.<name>`. */
export type ScriptsRegistryOptions = {
  [Name in keyof ScriptRegistryInputs]?:
    ScriptRegistryInputs[Name] | [ScriptRegistryInputs[Name], { trigger?: ScriptConfigTrigger; privacy?: PrivacyFlags }]
}

/** What a registry entry with a consent API is told; `default` runs once before the script's own setup. */
export interface ScriptRegistryConsent {
  default(window: Window): void
  accept(categories: Record<string, boolean>, window: Window): void
  revoke(window: Window): void
}

/** One registry script; `useScript<Name>` is `useScript(script(input), { trigger, use: () => use(input) })` once `schema` accepted the input. */
export interface ScriptRegistryEntry<I = any, T = any> {
  /** The config key: `googleAnalytics`. */
  name: string
  /** The input, written by Hamur; an issue's message starts with its key (`id "UA-1" is not …`). */
  schema: StandardSchemaV1<unknown, I>
  /** The URL and attributes; `key` defaults to `name`. */
  script(input: I): ScriptInput
  /** Before load, once per page session: a dataLayer, a queue function. */
  setup?(input: I, window: Window): void
  /** The SDK once loaded: what `proxy` replays against. */
  use(input: I): T | undefined
  trigger: ScriptConfigTrigger
  /** What the script and its requests reach (CSP `script-src` and `connect-src`). */
  hosts: string[]
  /** `scripts.bundle` may name it: its file works when served from the app's origin. */
  bundle?: boolean
  /** Told each `accept()` and `revoke()` when the trigger is a consent trigger (`useScriptTriggerConsent`). */
  consent?(input: I): ScriptRegistryConsent
  /** The app forwards the script's collection requests; built when `scripts.registry` names the entry on a server preset. */
  proxy?: ScriptProxy
  /** An entry `scripts:registry` adds: the module that default-exports it, an absolute path or a package specifier, which the client imports when `scripts.registry` names it. */
  from?: string
}

/** The options of `useScript<Name>`: `use` is the entry's own. */
export type ScriptRegistryOptions<T = unknown> = Omit<UseScriptOptions<T>, "use">

/** `"visible"`, `"mouseover"`, or the names of the events on the element that load the script. */
export type ScriptElementTrigger = "visible" | "mouseover" | string[]

/** `useScriptTriggerIdleTimeout`'s options. */
export interface ScriptTriggerIdleTimeoutOptions {
  /** Milliseconds after which the script loads even if the browser never idles. Default 3000. */
  timeout?: number
}

/** `useScriptTriggerInteraction`'s options. */
export interface ScriptTriggerInteractionOptions<Target = EventTarget> {
  /** Default `["scroll", "pointerdown", "keydown"]`. */
  events?: string[]
  /** Default `window`. */
  target?: Target
}

/** `useScriptTriggerElement`'s options; `el` is the library's element ref. */
export interface ScriptTriggerElementOptions<El> {
  trigger: ScriptElementTrigger
  el: El
}

/** The app's one consent object, a trigger resolved by `accept()`; `for(category)` is the trigger of one category. */
export interface ScriptConsent extends Promise<void> {
  /** No argument or `true` accepts every category; a record is the whole choice, and a category it leaves out or sets `false` is not granted. A no-op on the server. */
  accept(categories?: true | Record<string, boolean>): void
  /** Stops later loads; a script that is loaded stays. A no-op on the server. */
  revoke(): void
  /** Resolves while `category` is granted; the same promise for each call with that name. */
  for(category: string): Promise<void>
}

/** `"onIdle"` waits for the first idle callback after consent, a promise for itself. */
export type PostConsentTrigger = "onIdle" | Promise<unknown>

/** `useScriptTriggerConsent`'s options; `Consent` is the library's reactive boolean. */
export interface ScriptTriggerConsentOptions<Consent = never> {
  /** The app's stored choice: `true` accepts every category, a later `false` revokes; a promise is read once. */
  consent?: Promise<boolean> | Consent
  postConsentTrigger?: PostConsentTrigger
}

/** What `useScriptEventPage` hands its callback after a client navigation. */
export interface ScriptPage {
  title: string
  /** `location.pathname + location.search`. */
  path: string
}
