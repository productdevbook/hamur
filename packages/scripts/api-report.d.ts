// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/scripts
declare module "@hamur/scripts" {
  type AhrefsAnalyticsApi = Record<string, never>
  interface AhrefsAnalyticsInput {
    key: string
  }
  interface BingUetApi {
    uetq: {
      push(command: string, ...args: unknown[]): void
    }
  }
  interface BingUetInput {
    id: string | number
  }
  type BlueskyEmbedApi = Record<string, never>
  type BlueskyEmbedInput = Record<string, never>
  interface CalendlyApi {
    Calendly: {
      initInlineWidget(options: {
        url: string
        parentElement: Element
        prefill?: Record<string, unknown>
        utm?: Record<string, string>
      }): void
      initPopupWidget(options: { url: string; prefill?: Record<string, unknown>; utm?: Record<string, string> }): void
      initBadgeWidget(options: {
        url: string
        text: string
        color: string
        textColor: string
        branding?: boolean
      }): void
      showPopupWidget(url: string): void
      closePopupWidget(): void
    }
  }
  type CalendlyInput = Record<string, never>
  interface ClarityApi {
    clarity: (command: "set" | "event" | "identify" | "consent" | "upgrade", ...args: unknown[]) => void
  }
  interface ClarityInput {
    id: string
  }
  interface CloudflareWebAnalyticsApi {
    __cfBeacon: {
      token: string
      spa?: boolean
    }
  }
  interface CloudflareWebAnalyticsInput {
    token: string
    spa?: boolean
  }
  interface CrispApi {
    $crisp: {
      push(command: unknown[]): void
    }
  }
  export interface CrispFacadeProps {
    websiteId: string
  }
  interface CrispInput {
    id: string
  }
  interface DatabuddyApi {
    databuddy: {
      track(event: string, properties?: Record<string, unknown>): void
      screenView(properties?: Record<string, unknown>): void
    }
  }
  interface DatabuddyInput {
    clientId: string
  }
  export type FacadeTriggerName = "click" | "visible" | "mouseover"
  interface FathomAnalyticsApi {
    fathom: {
      trackPageview(options?: { url?: string; referrer?: string }): void
      trackEvent(
        name: string,
        options?: {
          _value?: number
        },
      ): void
      blockTrackingForMe(): void
      enableTrackingForMe(): void
    }
  }
  interface FathomAnalyticsInput {
    site: string
    spa?: "auto" | "history" | "hash"
    honorDNT?: boolean
  }
  interface Fbq {
    (command: "init", pixelId: string, userData?: Record<string, unknown>): void
    (command: "track", event: string, parameters?: Record<string, unknown>): void
    (command: "trackCustom", event: string, parameters?: Record<string, unknown>): void
    (command: "consent", action: "grant" | "revoke"): void
  }
  interface GoogleAdsenseApi {
    adsbygoogle: {
      push(parameters: Record<string, unknown>): number
    }
  }
  interface GoogleAdsenseInput {
    client: string
  }
  interface GoogleAnalyticsApi {
    gtag: Gtag
    dataLayer: unknown[]
  }
  interface GoogleAnalyticsInput {
    id: string
    l?: string
  }
  interface GoogleMapsApi {
    maps: {
      importLibrary(name: string): Promise<unknown>
    } & Record<string, unknown>
  }
  interface GoogleMapsInput {
    apiKey: string
    libraries?: string[]
    language?: string
    region?: string
  }
  interface GoogleRecaptchaApi {
    grecaptcha: {
      ready(callback: () => void): void
      execute(
        siteKey: string,
        options: {
          action: string
        },
      ): Promise<string>
      render(container: string | Element, parameters: Record<string, unknown>): number
      getResponse(widgetId?: number): string
      reset(widgetId?: number): void
    }
  }
  interface GoogleRecaptchaInput {
    siteKey: string
    version?: "v2" | "v3"
    hl?: string
  }
  interface GoogleSignInApi {
    google: {
      accounts: {
        id: {
          initialize(
            config: {
              callback?: (response: { credential: string; select_by: string }) => void
              client_id?: string
            } & Record<string, unknown>,
          ): void
          renderButton(parent: Element, options: Record<string, unknown>): void
          prompt(listener?: (notification: unknown) => void): void
          cancel(): void
          disableAutoSelect(): void
          revoke(hint: string, done?: (response: unknown) => void): void
        }
      }
    }
  }
  interface GoogleSignInInput {
    clientId: string
  }
  interface GoogleTagManagerApi {
    dataLayer: unknown[]
  }
  interface GoogleTagManagerInput {
    id: string
    l?: string
    auth?: string
    preview?: string
  }
  interface Gtag {
    (command: "js", date: Date): void
    (command: "config", targetId: string, params?: Record<string, unknown>): void
    (command: "event", name: string, params?: Record<string, unknown>): void
    (command: "set", params: Record<string, unknown>): void
    (command: "consent", mode: "default" | "update", params: Record<string, "granted" | "denied">): void
    (command: "get", targetId: string, field: string, callback: (value: unknown) => void): void
  }
  export interface HamurScripts {}
  interface HotjarApi {
    hj: (command: "event" | "identify" | "stateChange", ...args: unknown[]) => void
  }
  interface HotjarInput {
    id: string | number
    sv?: number
  }
  interface InstagramEmbedApi {
    instgrm: {
      Embeds: {
        process(): void
      }
    }
  }
  type InstagramEmbedInput = Record<string, never>
  interface IntercomApi {
    Intercom: (
      command: "boot" | "update" | "show" | "hide" | "shutdown" | "showNewMessage" | "trackEvent" | "onShow" | "onHide",
      ...args: unknown[]
    ) => unknown
  }
  export interface IntercomFacadeProps {
    appId: string
  }
  interface IntercomInput {
    appId: string
    apiBase?: string
  }
  export interface LatLng {
    lat: number
    lng: number
  }
  interface LeafletApi {
    L: Record<string, any> & {
      map(element: string | Element, options?: Record<string, unknown>): unknown
    }
  }
  interface LeafletInput {
    version?: string
  }
  interface LemonSqueezyApi {
    createLemonSqueezy(): void
    LemonSqueezy: {
      Setup(options: { eventHandler?: (event: { event: string; data?: unknown }) => void }): void
      Refresh(): void
      Url: {
        Open(url: string): void
        Close(): void
      }
    }
  }
  type LemonSqueezyInput = Record<string, never>
  interface LinkedinInsightApi {
    lintrk: (
      command: "track",
      parameters: {
        conversion_id: number
      },
    ) => void
  }
  interface LinkedinInsightInput {
    id: string | number
  }
  interface MaplibreApi {
    maplibregl: Record<string, any> & {
      Map: new (options: Record<string, unknown>) => unknown
    }
  }
  interface MaplibreInput {
    version?: string
  }
  export interface MapsFacadeProps {
    apiKey: string
    center: LatLng
    zoom: number
    markers?: LatLng[]
    ratio?: number
  }
  interface MatomoAnalyticsApi {
    _paq: {
      push(command: unknown[]): void
    }
  }
  interface MatomoAnalyticsInput {
    matomoUrl: string
    siteId: string | number
    trackerUrl?: string
  }
  interface MetaPixelApi {
    fbq: Fbq
  }
  interface MetaPixelInput {
    id: string | number
  }
  interface MixpanelApi {
    mixpanel: {
      track(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string): void
      reset(): void
      register(properties: Record<string, unknown>): void
      people: {
        set(properties: Record<string, unknown>): void
      }
      opt_in_tracking(): void
      opt_out_tracking(): void
    }
  }
  interface MixpanelInput {
    token: string
    apiHost?: string
  }
  type NpmApi = Record<string, unknown>
  interface NpmInput {
    packageName: string
    file?: string
    version?: string
    registry?: "jsdelivr" | "unpkg" | "cdnjs"
  }
  interface PaypalApi {
    paypal: {
      Buttons(options: Record<string, unknown>): {
        render(container: string | Element): Promise<void>
        isEligible(): boolean
      }
    } & Record<string, unknown>
  }
  interface PaypalInput {
    clientId: string
    currency?: string
    components?: string[]
  }
  interface PlausibleAnalyticsApi {
    plausible: (event: string, options?: PlausibleEventOptions) => void
  }
  interface PlausibleAnalyticsInput {
    domain: string
    extensions?: string[]
    apiHost?: string
  }
  interface PlausibleEventOptions {
    props?: Record<string, string | number | boolean>
    revenue?: {
      currency: string
      amount: number
    }
    u?: string
    callback?: () => void
  }
  export type PostConsentTrigger = "onIdle" | Promise<unknown>
  interface PosthogApi {
    posthog: {
      capture(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string, properties?: Record<string, unknown>): void
      reset(): void
      register(properties: Record<string, unknown>): void
      isFeatureEnabled(flag: string): boolean | undefined
      getFeatureFlag(flag: string): boolean | string | undefined
      opt_in_capturing(): void
      opt_out_capturing(): void
    }
  }
  interface PosthogInput {
    apiKey: string
    region?: "us" | "eu"
    apiHost?: string
    config?: Record<string, unknown>
  }
  export interface PrivacyFlags {
    ip?: boolean
    userAgent?: boolean
    language?: boolean
    screen?: boolean
    timezone?: boolean
    hardware?: boolean
  }
  interface RedditPixelApi {
    rdt: (command: "init" | "track" | "disableFirstPartyCookies", ...args: unknown[]) => void
  }
  interface RedditPixelInput {
    id: string
  }
  interface RybbitApi {
    rybbit: {
      pageview(): void
      event(name: string, properties?: Record<string, unknown>): void
      identify(userId: string): void
      clearUserId(): void
    }
  }
  interface RybbitInput {
    siteId: string | number
    host?: string
  }
  export interface ScriptActions<T = unknown> {
    load(): Promise<T | undefined>
    remove(): boolean
    reload(): Promise<T | undefined>
    onLoaded(callback: (value: T | undefined) => void): () => void
    onError(callback: (error: Error) => void): () => void
    warmup(strategy: WarmupStrategy): void
    dispose(): void
  }
  export type ScriptConfigTrigger = "client" | "server" | "manual"
  export interface ScriptConsent extends Promise<void> {
    accept(categories?: true | Record<string, boolean>): void
    revoke(): void
    for(category: string): Promise<void>
  }
  export interface ScriptDefaultOptions {
    trigger?: ScriptConfigTrigger
    warmupStrategy?: false | WarmupStrategy
    crossorigin?: "anonymous" | "use-credentials" | false
  }
  export type ScriptElementTrigger = "visible" | "mouseover" | string[]
  export interface ScriptInput {
    src: string
    async?: boolean
    defer?: boolean
    type?: string
    nomodule?: boolean
    integrity?: string
    crossorigin?: "anonymous" | "use-credentials" | false
    referrerpolicy?: ReferrerPolicy
    key?: string
    [data: `data-${string}`]: string
  }
  export interface ScriptPage {
    title: string
    path: string
  }
  export interface ScriptProps<T = unknown> extends Omit<ScriptInput, "src"> {
    src: string
    trigger?: ScriptTrigger
    onLoad?: (value: T | undefined) => void
    onReady?: (value: T | undefined) => void
    onError?: (error: Error) => void
  }
  export interface ScriptProxy {
    vendor: string
    upstream: string[]
    privacy: PrivacyFlags
    params: Partial<Record<keyof PrivacyFlags, string[]>>
    rewrite?: Array<[string, string]>
  }
  export interface ScriptRegistryApis {
    googleAnalytics: import("./src/registry/google-analytics.ts").GoogleAnalyticsApi
    googleTagManager: import("./src/registry/google-tag-manager.ts").GoogleTagManagerApi
    plausibleAnalytics: import("./src/registry/plausible-analytics.ts").PlausibleAnalyticsApi
    umamiAnalytics: import("./src/registry/umami-analytics.ts").UmamiAnalyticsApi
    fathomAnalytics: import("./src/registry/fathom-analytics.ts").FathomAnalyticsApi
    cloudflareWebAnalytics: import("./src/registry/cloudflare-web-analytics.ts").CloudflareWebAnalyticsApi
    vercelAnalytics: import("./src/registry/vercel-analytics.ts").VercelAnalyticsApi
    posthog: import("./src/registry/posthog.ts").PosthogApi
    matomoAnalytics: import("./src/registry/matomo-analytics.ts").MatomoAnalyticsApi
    clarity: import("./src/registry/clarity.ts").ClarityApi
    hotjar: import("./src/registry/hotjar.ts").HotjarApi
    metaPixel: import("./src/registry/meta-pixel.ts").MetaPixelApi
    stripe: import("./src/registry/stripe.ts").StripeApi
    intercom: import("./src/registry/intercom.ts").IntercomApi
    crisp: import("./src/registry/crisp.ts").CrispApi
    youtubePlayer: import("./src/registry/youtube-player.ts").YoutubePlayerApi
    vimeoPlayer: import("./src/registry/vimeo-player.ts").VimeoPlayerApi
    googleMaps: import("./src/registry/google-maps.ts").GoogleMapsApi
    googleRecaptcha: import("./src/registry/google-recaptcha.ts").GoogleRecaptchaApi
    ahrefsAnalytics: import("./src/registry/ahrefs-analytics.ts").AhrefsAnalyticsApi
    bingUet: import("./src/registry/bing-uet.ts").BingUetApi
    blueskyEmbed: import("./src/registry/bluesky-embed.ts").BlueskyEmbedApi
    calendly: import("./src/registry/calendly.ts").CalendlyApi
    databuddy: import("./src/registry/databuddy.ts").DatabuddyApi
    googleAdsense: import("./src/registry/google-adsense.ts").GoogleAdsenseApi
    googleSignIn: import("./src/registry/google-sign-in.ts").GoogleSignInApi
    instagramEmbed: import("./src/registry/instagram-embed.ts").InstagramEmbedApi
    leaflet: import("./src/registry/leaflet.ts").LeafletApi
    lemonSqueezy: import("./src/registry/lemon-squeezy.ts").LemonSqueezyApi
    linkedinInsight: import("./src/registry/linkedin-insight.ts").LinkedinInsightApi
    maplibre: import("./src/registry/maplibre.ts").MaplibreApi
    mixpanel: import("./src/registry/mixpanel.ts").MixpanelApi
    npm: import("./src/registry/npm.ts").NpmApi
    paypal: import("./src/registry/paypal.ts").PaypalApi
    redditPixel: import("./src/registry/reddit-pixel.ts").RedditPixelApi
    rybbit: import("./src/registry/rybbit.ts").RybbitApi
    segment: import("./src/registry/segment.ts").SegmentApi
    snapchatPixel: import("./src/registry/snapchat-pixel.ts").SnapchatPixelApi
    speedcurve: import("./src/registry/speedcurve.ts").SpeedcurveApi
    tiktokPixel: import("./src/registry/tiktok-pixel.ts").TiktokPixelApi
    tawk: import("./src/registry/tawk.ts").TawkApi
    usercentrics: import("./src/registry/usercentrics.ts").UsercentricsApi
    xEmbed: import("./src/registry/x-embed.ts").XEmbedApi
    xPixel: import("./src/registry/x-pixel.ts").XPixelApi
  }
  export interface ScriptRegistryConsent {
    default(window: Window): void
    accept(categories: Record<string, boolean>, window: Window): void
    revoke(window: Window): void
  }
  export interface ScriptRegistryEntry<I = any, T = any> {
    name: string
    schema: StandardSchemaV1<unknown, I>
    script(input: I): ScriptInput
    setup?(input: I, window: Window): void
    use(input: I): T | undefined
    trigger: ScriptConfigTrigger
    hosts: string[]
    bundle?: boolean
    consent?(input: I): ScriptRegistryConsent
    proxy?: ScriptProxy
    from?: string
  }
  export interface ScriptRegistryInputs {
    googleAnalytics: import("./src/registry/google-analytics.ts").GoogleAnalyticsInput
    googleTagManager: import("./src/registry/google-tag-manager.ts").GoogleTagManagerInput
    plausibleAnalytics: import("./src/registry/plausible-analytics.ts").PlausibleAnalyticsInput
    umamiAnalytics: import("./src/registry/umami-analytics.ts").UmamiAnalyticsInput
    fathomAnalytics: import("./src/registry/fathom-analytics.ts").FathomAnalyticsInput
    cloudflareWebAnalytics: import("./src/registry/cloudflare-web-analytics.ts").CloudflareWebAnalyticsInput
    vercelAnalytics: import("./src/registry/vercel-analytics.ts").VercelAnalyticsInput
    posthog: import("./src/registry/posthog.ts").PosthogInput
    matomoAnalytics: import("./src/registry/matomo-analytics.ts").MatomoAnalyticsInput
    clarity: import("./src/registry/clarity.ts").ClarityInput
    hotjar: import("./src/registry/hotjar.ts").HotjarInput
    metaPixel: import("./src/registry/meta-pixel.ts").MetaPixelInput
    stripe: import("./src/registry/stripe.ts").StripeInput
    intercom: import("./src/registry/intercom.ts").IntercomInput
    crisp: import("./src/registry/crisp.ts").CrispInput
    youtubePlayer: import("./src/registry/youtube-player.ts").YoutubePlayerInput
    vimeoPlayer: import("./src/registry/vimeo-player.ts").VimeoPlayerInput
    googleMaps: import("./src/registry/google-maps.ts").GoogleMapsInput
    googleRecaptcha: import("./src/registry/google-recaptcha.ts").GoogleRecaptchaInput
    ahrefsAnalytics: import("./src/registry/ahrefs-analytics.ts").AhrefsAnalyticsInput
    bingUet: import("./src/registry/bing-uet.ts").BingUetInput
    blueskyEmbed: import("./src/registry/bluesky-embed.ts").BlueskyEmbedInput
    calendly: import("./src/registry/calendly.ts").CalendlyInput
    databuddy: import("./src/registry/databuddy.ts").DatabuddyInput
    googleAdsense: import("./src/registry/google-adsense.ts").GoogleAdsenseInput
    googleSignIn: import("./src/registry/google-sign-in.ts").GoogleSignInInput
    instagramEmbed: import("./src/registry/instagram-embed.ts").InstagramEmbedInput
    leaflet: import("./src/registry/leaflet.ts").LeafletInput
    lemonSqueezy: import("./src/registry/lemon-squeezy.ts").LemonSqueezyInput
    linkedinInsight: import("./src/registry/linkedin-insight.ts").LinkedinInsightInput
    maplibre: import("./src/registry/maplibre.ts").MaplibreInput
    mixpanel: import("./src/registry/mixpanel.ts").MixpanelInput
    npm: import("./src/registry/npm.ts").NpmInput
    paypal: import("./src/registry/paypal.ts").PaypalInput
    redditPixel: import("./src/registry/reddit-pixel.ts").RedditPixelInput
    rybbit: import("./src/registry/rybbit.ts").RybbitInput
    segment: import("./src/registry/segment.ts").SegmentInput
    snapchatPixel: import("./src/registry/snapchat-pixel.ts").SnapchatPixelInput
    speedcurve: import("./src/registry/speedcurve.ts").SpeedcurveInput
    tiktokPixel: import("./src/registry/tiktok-pixel.ts").TiktokPixelInput
    tawk: import("./src/registry/tawk.ts").TawkInput
    usercentrics: import("./src/registry/usercentrics.ts").UsercentricsInput
    xEmbed: import("./src/registry/x-embed.ts").XEmbedInput
    xPixel: import("./src/registry/x-pixel.ts").XPixelInput
  }
  export type ScriptRegistryOptions<T = unknown> = Omit<UseScriptOptions<T>, "use">
  export type ScriptStatus = "awaitingLoad" | "loading" | "loaded" | "error" | "removed"
  export type ScriptTrigger = "client" | "server" | "manual" | Promise<unknown>
  export interface ScriptTriggerConsentOptions<Consent = never> {
    consent?: Promise<boolean> | Consent
    postConsentTrigger?: PostConsentTrigger
  }
  export interface ScriptTriggerElementOptions<El> {
    trigger: ScriptElementTrigger
    el: El
  }
  export interface ScriptTriggerIdleTimeoutOptions {
    timeout?: number
  }
  export interface ScriptTriggerInteractionOptions<Target = EventTarget> {
    events?: string[]
    target?: Target
  }
  export type ScriptsGlobalsOptions = Record<
    string,
    | string
    | [
        input: string | ScriptInput,
        options?: {
          trigger?: ScriptConfigTrigger
        },
      ]
  >
  export interface ScriptsOptions {
    registry?: ScriptsRegistryOptions
    globals?: ScriptsGlobalsOptions
    defaultScriptOptions?: ScriptDefaultOptions
    bundle?: string[]
    bundleFallback?: boolean
    privacy?: PrivacyFlags
    debug?: boolean
  }
  export type ScriptsRegistryOptions = {
    [Name in keyof ScriptRegistryInputs]?:
      | ScriptRegistryInputs[Name]
      | [
          ScriptRegistryInputs[Name],
          {
            trigger?: ScriptConfigTrigger
            privacy?: PrivacyFlags
          },
        ]
  }
  interface SegmentApi {
    analytics: {
      track(event: string, properties?: Record<string, unknown>): void
      page(name?: string, properties?: Record<string, unknown>): void
      identify(userId: string, traits?: Record<string, unknown>): void
      group(groupId: string, traits?: Record<string, unknown>): void
      alias(userId: string, previousId?: string): void
      reset(): void
    }
  }
  interface SegmentInput {
    writeKey: string
  }
  interface SnapchatPixelApi {
    snaptr: (command: "init" | "track", ...args: unknown[]) => void
  }
  interface SnapchatPixelInput {
    id: string
  }
  interface SpeedcurveApi {
    LUX: {
      send(): void
      init(): void
      addData(name: string, value: string | number | boolean): void
      mark(name: string): void
      measure(name: string, start?: string, end?: string): void
      label?: string
    }
  }
  interface SpeedcurveInput {
    id: string | number
  }
  interface StripeApi {
    Stripe: (publishableKey: string, options?: Record<string, unknown>) => unknown
  }
  type StripeInput = Record<string, never>
  interface TawkApi {
    Tawk_API: {
      maximize(): void
      minimize(): void
      toggle(): void
      popup(): void
      showWidget(): void
      hideWidget(): void
      toggleVisibility(): void
      setAttributes(attributes: Record<string, unknown>, callback?: (error?: unknown) => void): void
      addEvent(name: string, metadata?: Record<string, unknown>, callback?: (error?: unknown) => void): void
      onLoad?: () => void
    }
  }
  interface TawkInput {
    propertyId: string
    widgetId: string
  }
  interface TiktokPixelApi {
    ttq: {
      page(): void
      track(event: string, parameters?: Record<string, unknown>): void
      identify(parameters: Record<string, unknown>): void
      holdConsent(): void
      grantConsent(): void
      revokeConsent(): void
    }
  }
  interface TiktokPixelInput {
    id: string
  }
  interface UmamiAnalyticsApi {
    umami: {
      track(event?: string | Record<string, unknown>, data?: Record<string, unknown>): void
      identify(id: string | Record<string, unknown>, data?: Record<string, unknown>): void
    }
  }
  interface UmamiAnalyticsInput {
    websiteId: string
    hostUrl?: string
    domains?: string[]
  }
  export type UseScript<T, S> = ScriptActions<T> & {
    readonly status: S
    readonly proxy: T
  }
  export interface UseScriptOptions<T = unknown> {
    trigger?: ScriptTrigger
    use?: () => T | undefined
    warmupStrategy?: false | WarmupStrategy
  }
  export type UseScripts<S> = {
    readonly [Name in keyof HamurScripts]?: UseScript<HamurScripts[Name], S>
  }
  interface UsercentricsApi {
    UC_UI: {
      isInitialized(): boolean
      showFirstLayer(): Promise<void>
      showSecondLayer(): Promise<void>
      acceptAllConsents(): Promise<void>
      denyAllConsents(): Promise<void>
      closeCMP(): void
    }
  }
  interface UsercentricsInput {
    id: string
  }
  interface VercelAnalyticsApi {
    va: (event: "event" | "pageview" | "beforeSend", properties?: unknown) => void
  }
  interface VercelAnalyticsInput {
    mode?: "auto" | "development" | "production"
    debug?: boolean
  }
  export interface VimeoFacadeProps {
    videoId: string | number
    title?: string
    ratio?: number
  }
  interface VimeoPlayerApi {
    Vimeo: {
      Player: new (element: string | Element, options?: Record<string, unknown>) => unknown
    }
  }
  type VimeoPlayerInput = Record<string, never>
  export type WarmupStrategy = "preload" | "preconnect" | "dns-prefetch"
  interface XEmbedApi {
    twttr: {
      widgets: {
        load(element?: Element): void
        createTweet(
          tweetId: string,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
        createTimeline(
          source: Record<string, unknown>,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
      }
      ready(callback: (twttr: unknown) => void): void
    }
  }
  type XEmbedInput = Record<string, never>
  interface XPixelApi {
    twq: (command: "config" | "event", ...args: unknown[]) => void
  }
  interface XPixelInput {
    id: string
  }
  export interface YouTubeFacadeProps {
    videoId: string
    title?: string
    playerVars?: Record<string, string | number>
    ratio?: number
    host?: string
  }
  interface YoutubePlayerApi {
    YT: {
      Player: new (element: string | Element, options: Record<string, unknown>) => unknown
      loaded?: number
      ready?(callback: () => void): void
    }
  }
  type YoutubePlayerInput = Record<string, never>
  const _default: import("hamur/kit").HamurModule<ScriptsOptions, ScriptsOptions>
  export { _default as default }
}
declare module "hamur" {
  interface HamurHooks {
    "scripts:registry": (entries: Record<string, ScriptRegistryEntry>) => void | Promise<void>
  }
}

// @hamur/scripts/react
declare module "@hamur/scripts/react" {
  type AhrefsAnalyticsApi = Record<string, never>
  interface AhrefsAnalyticsInput {
    key: string
  }
  interface BingUetApi {
    uetq: {
      push(command: string, ...args: unknown[]): void
    }
  }
  interface BingUetInput {
    id: string | number
  }
  type BlueskyEmbedApi = Record<string, never>
  type BlueskyEmbedInput = Record<string, never>
  interface CalendlyApi {
    Calendly: {
      initInlineWidget(options: {
        url: string
        parentElement: Element
        prefill?: Record<string, unknown>
        utm?: Record<string, string>
      }): void
      initPopupWidget(options: { url: string; prefill?: Record<string, unknown>; utm?: Record<string, string> }): void
      initBadgeWidget(options: {
        url: string
        text: string
        color: string
        textColor: string
        branding?: boolean
      }): void
      showPopupWidget(url: string): void
      closePopupWidget(): void
    }
  }
  type CalendlyInput = Record<string, never>
  interface ClarityApi {
    clarity: (command: "set" | "event" | "identify" | "consent" | "upgrade", ...args: unknown[]) => void
  }
  interface ClarityInput {
    id: string
  }
  interface CloudflareWebAnalyticsApi {
    __cfBeacon: {
      token: string
      spa?: boolean
    }
  }
  interface CloudflareWebAnalyticsInput {
    token: string
    spa?: boolean
  }
  interface CrispApi {
    $crisp: {
      push(command: unknown[]): void
    }
  }
  export function CrispFacade(props: CrispFacadeProps & FacadeProps): ReactNode
  interface CrispFacadeProps {
    websiteId: string
  }
  interface CrispInput {
    id: string
  }
  interface DatabuddyApi {
    databuddy: {
      track(event: string, properties?: Record<string, unknown>): void
      screenView(properties?: Record<string, unknown>): void
    }
  }
  interface DatabuddyInput {
    clientId: string
  }
  export interface FacadeProps {
    trigger?: FacadeTriggerName | Promise<void>
    children?: ReactNode
    loading?: ReactNode
    error?: ReactNode
  }
  type FacadeTriggerName = "click" | "visible" | "mouseover"
  interface FathomAnalyticsApi {
    fathom: {
      trackPageview(options?: { url?: string; referrer?: string }): void
      trackEvent(
        name: string,
        options?: {
          _value?: number
        },
      ): void
      blockTrackingForMe(): void
      enableTrackingForMe(): void
    }
  }
  interface FathomAnalyticsInput {
    site: string
    spa?: "auto" | "history" | "hash"
    honorDNT?: boolean
  }
  interface Fbq {
    (command: "init", pixelId: string, userData?: Record<string, unknown>): void
    (command: "track", event: string, parameters?: Record<string, unknown>): void
    (command: "trackCustom", event: string, parameters?: Record<string, unknown>): void
    (command: "consent", action: "grant" | "revoke"): void
  }
  interface GoogleAdsenseApi {
    adsbygoogle: {
      push(parameters: Record<string, unknown>): number
    }
  }
  interface GoogleAdsenseInput {
    client: string
  }
  export function GoogleAnalytics({ id, trigger }: GoogleAnalyticsProps): null
  interface GoogleAnalyticsApi {
    gtag: Gtag
    dataLayer: unknown[]
  }
  interface GoogleAnalyticsInput {
    id: string
    l?: string
  }
  export interface GoogleAnalyticsProps {
    id: string
    trigger?: ScriptTrigger
  }
  export function GoogleMaps(props: MapsFacadeProps & FacadeProps): ReactNode
  interface GoogleMapsApi {
    maps: {
      importLibrary(name: string): Promise<unknown>
    } & Record<string, unknown>
  }
  interface GoogleMapsInput {
    apiKey: string
    libraries?: string[]
    language?: string
    region?: string
  }
  interface GoogleRecaptchaApi {
    grecaptcha: {
      ready(callback: () => void): void
      execute(
        siteKey: string,
        options: {
          action: string
        },
      ): Promise<string>
      render(container: string | Element, parameters: Record<string, unknown>): number
      getResponse(widgetId?: number): string
      reset(widgetId?: number): void
    }
  }
  interface GoogleRecaptchaInput {
    siteKey: string
    version?: "v2" | "v3"
    hl?: string
  }
  interface GoogleSignInApi {
    google: {
      accounts: {
        id: {
          initialize(
            config: {
              callback?: (response: { credential: string; select_by: string }) => void
              client_id?: string
            } & Record<string, unknown>,
          ): void
          renderButton(parent: Element, options: Record<string, unknown>): void
          prompt(listener?: (notification: unknown) => void): void
          cancel(): void
          disableAutoSelect(): void
          revoke(hint: string, done?: (response: unknown) => void): void
        }
      }
    }
  }
  interface GoogleSignInInput {
    clientId: string
  }
  export function GoogleTagManager({ id, trigger }: GoogleTagManagerProps): null
  interface GoogleTagManagerApi {
    dataLayer: unknown[]
  }
  interface GoogleTagManagerInput {
    id: string
    l?: string
    auth?: string
    preview?: string
  }
  export interface GoogleTagManagerProps {
    id: string
    trigger?: ScriptTrigger
  }
  interface Gtag {
    (command: "js", date: Date): void
    (command: "config", targetId: string, params?: Record<string, unknown>): void
    (command: "event", name: string, params?: Record<string, unknown>): void
    (command: "set", params: Record<string, unknown>): void
    (command: "consent", mode: "default" | "update", params: Record<string, "granted" | "denied">): void
    (command: "get", targetId: string, field: string, callback: (value: unknown) => void): void
  }
  interface HamurScripts {}
  interface HotjarApi {
    hj: (command: "event" | "identify" | "stateChange", ...args: unknown[]) => void
  }
  interface HotjarInput {
    id: string | number
    sv?: number
  }
  interface InstagramEmbedApi {
    instgrm: {
      Embeds: {
        process(): void
      }
    }
  }
  type InstagramEmbedInput = Record<string, never>
  interface IntercomApi {
    Intercom: (
      command: "boot" | "update" | "show" | "hide" | "shutdown" | "showNewMessage" | "trackEvent" | "onShow" | "onHide",
      ...args: unknown[]
    ) => unknown
  }
  export function IntercomFacade(props: IntercomFacadeProps & FacadeProps): ReactNode
  interface IntercomFacadeProps {
    appId: string
  }
  interface IntercomInput {
    appId: string
    apiBase?: string
  }
  interface LatLng {
    lat: number
    lng: number
  }
  interface LeafletApi {
    L: Record<string, any> & {
      map(element: string | Element, options?: Record<string, unknown>): unknown
    }
  }
  interface LeafletInput {
    version?: string
  }
  interface LemonSqueezyApi {
    createLemonSqueezy(): void
    LemonSqueezy: {
      Setup(options: { eventHandler?: (event: { event: string; data?: unknown }) => void }): void
      Refresh(): void
      Url: {
        Open(url: string): void
        Close(): void
      }
    }
  }
  type LemonSqueezyInput = Record<string, never>
  interface LinkedinInsightApi {
    lintrk: (
      command: "track",
      parameters: {
        conversion_id: number
      },
    ) => void
  }
  interface LinkedinInsightInput {
    id: string | number
  }
  interface MaplibreApi {
    maplibregl: Record<string, any> & {
      Map: new (options: Record<string, unknown>) => unknown
    }
  }
  interface MaplibreInput {
    version?: string
  }
  interface MapsFacadeProps {
    apiKey: string
    center: LatLng
    zoom: number
    markers?: LatLng[]
    ratio?: number
  }
  interface MatomoAnalyticsApi {
    _paq: {
      push(command: unknown[]): void
    }
  }
  interface MatomoAnalyticsInput {
    matomoUrl: string
    siteId: string | number
    trackerUrl?: string
  }
  interface MetaPixelApi {
    fbq: Fbq
  }
  interface MetaPixelInput {
    id: string | number
  }
  interface MixpanelApi {
    mixpanel: {
      track(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string): void
      reset(): void
      register(properties: Record<string, unknown>): void
      people: {
        set(properties: Record<string, unknown>): void
      }
      opt_in_tracking(): void
      opt_out_tracking(): void
    }
  }
  interface MixpanelInput {
    token: string
    apiHost?: string
  }
  type NpmApi = Record<string, unknown>
  interface NpmInput {
    packageName: string
    file?: string
    version?: string
    registry?: "jsdelivr" | "unpkg" | "cdnjs"
  }
  interface PaypalApi {
    paypal: {
      Buttons(options: Record<string, unknown>): {
        render(container: string | Element): Promise<void>
        isEligible(): boolean
      }
    } & Record<string, unknown>
  }
  interface PaypalInput {
    clientId: string
    currency?: string
    components?: string[]
  }
  interface PlausibleAnalyticsApi {
    plausible: (event: string, options?: PlausibleEventOptions) => void
  }
  interface PlausibleAnalyticsInput {
    domain: string
    extensions?: string[]
    apiHost?: string
  }
  interface PlausibleEventOptions {
    props?: Record<string, string | number | boolean>
    revenue?: {
      currency: string
      amount: number
    }
    u?: string
    callback?: () => void
  }
  type PostConsentTrigger = "onIdle" | Promise<unknown>
  interface PosthogApi {
    posthog: {
      capture(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string, properties?: Record<string, unknown>): void
      reset(): void
      register(properties: Record<string, unknown>): void
      isFeatureEnabled(flag: string): boolean | undefined
      getFeatureFlag(flag: string): boolean | string | undefined
      opt_in_capturing(): void
      opt_out_capturing(): void
    }
  }
  interface PosthogInput {
    apiKey: string
    region?: "us" | "eu"
    apiHost?: string
    config?: Record<string, unknown>
  }
  interface RedditPixelApi {
    rdt: (command: "init" | "track" | "disableFirstPartyCookies", ...args: unknown[]) => void
  }
  interface RedditPixelInput {
    id: string
  }
  interface RybbitApi {
    rybbit: {
      pageview(): void
      event(name: string, properties?: Record<string, unknown>): void
      identify(userId: string): void
      clearUserId(): void
    }
  }
  interface RybbitInput {
    siteId: string | number
    host?: string
  }
  export function Script<T = unknown>({ trigger, onLoad, onReady, onError, ...input }: ScriptProps<T>): null
  interface ScriptActions<T = unknown> {
    load(): Promise<T | undefined>
    remove(): boolean
    reload(): Promise<T | undefined>
    onLoaded(callback: (value: T | undefined) => void): () => void
    onError(callback: (error: Error) => void): () => void
    warmup(strategy: WarmupStrategy): void
    dispose(): void
  }
  interface ScriptConsent extends Promise<void> {
    accept(categories?: true | Record<string, boolean>): void
    revoke(): void
    for(category: string): Promise<void>
  }
  type ScriptElementTrigger = "visible" | "mouseover" | string[]
  interface ScriptInput {
    src: string
    async?: boolean
    defer?: boolean
    type?: string
    nomodule?: boolean
    integrity?: string
    crossorigin?: "anonymous" | "use-credentials" | false
    referrerpolicy?: ReferrerPolicy
    key?: string
    [data: `data-${string}`]: string
  }
  interface ScriptPage {
    title: string
    path: string
  }
  export interface ScriptProps<T = unknown> extends Omit<ScriptInput, "src"> {
    src: string
    trigger?: ScriptTrigger
    onLoad?: (value: T | undefined) => void
    onReady?: (value: T | undefined) => void
    onError?: (error: Error) => void
  }
  type ScriptRegistryOptions<T = unknown> = Omit<UseScriptOptions<T>, "use">
  type ScriptStatus = "awaitingLoad" | "loading" | "loaded" | "error" | "removed"
  type ScriptTrigger = "client" | "server" | "manual" | Promise<unknown>
  interface ScriptTriggerConsentOptions<Consent = never> {
    consent?: Promise<boolean> | Consent
    postConsentTrigger?: PostConsentTrigger
  }
  interface ScriptTriggerElementOptions<El> {
    trigger: ScriptElementTrigger
    el: El
  }
  interface ScriptTriggerIdleTimeoutOptions {
    timeout?: number
  }
  interface ScriptTriggerInteractionOptions<Target = EventTarget> {
    events?: string[]
    target?: Target
  }
  interface SegmentApi {
    analytics: {
      track(event: string, properties?: Record<string, unknown>): void
      page(name?: string, properties?: Record<string, unknown>): void
      identify(userId: string, traits?: Record<string, unknown>): void
      group(groupId: string, traits?: Record<string, unknown>): void
      alias(userId: string, previousId?: string): void
      reset(): void
    }
  }
  interface SegmentInput {
    writeKey: string
  }
  interface SnapchatPixelApi {
    snaptr: (command: "init" | "track", ...args: unknown[]) => void
  }
  interface SnapchatPixelInput {
    id: string
  }
  interface SpeedcurveApi {
    LUX: {
      send(): void
      init(): void
      addData(name: string, value: string | number | boolean): void
      mark(name: string): void
      measure(name: string, start?: string, end?: string): void
      label?: string
    }
  }
  interface SpeedcurveInput {
    id: string | number
  }
  interface StripeApi {
    Stripe: (publishableKey: string, options?: Record<string, unknown>) => unknown
  }
  type StripeInput = Record<string, never>
  interface TawkApi {
    Tawk_API: {
      maximize(): void
      minimize(): void
      toggle(): void
      popup(): void
      showWidget(): void
      hideWidget(): void
      toggleVisibility(): void
      setAttributes(attributes: Record<string, unknown>, callback?: (error?: unknown) => void): void
      addEvent(name: string, metadata?: Record<string, unknown>, callback?: (error?: unknown) => void): void
      onLoad?: () => void
    }
  }
  interface TawkInput {
    propertyId: string
    widgetId: string
  }
  interface TiktokPixelApi {
    ttq: {
      page(): void
      track(event: string, parameters?: Record<string, unknown>): void
      identify(parameters: Record<string, unknown>): void
      holdConsent(): void
      grantConsent(): void
      revokeConsent(): void
    }
  }
  interface TiktokPixelInput {
    id: string
  }
  interface UmamiAnalyticsApi {
    umami: {
      track(event?: string | Record<string, unknown>, data?: Record<string, unknown>): void
      identify(id: string | Record<string, unknown>, data?: Record<string, unknown>): void
    }
  }
  interface UmamiAnalyticsInput {
    websiteId: string
    hostUrl?: string
    domains?: string[]
  }
  type UseScript<T, S> = ScriptActions<T> & {
    readonly status: S
    readonly proxy: T
  }
  interface UseScriptOptions<T = unknown> {
    trigger?: ScriptTrigger
    use?: () => T | undefined
    warmupStrategy?: false | WarmupStrategy
  }
  type UseScripts<S> = {
    readonly [Name in keyof HamurScripts]?: UseScript<HamurScripts[Name], S>
  }
  interface UsercentricsApi {
    UC_UI: {
      isInitialized(): boolean
      showFirstLayer(): Promise<void>
      showSecondLayer(): Promise<void>
      acceptAllConsents(): Promise<void>
      denyAllConsents(): Promise<void>
      closeCMP(): void
    }
  }
  interface UsercentricsInput {
    id: string
  }
  interface VercelAnalyticsApi {
    va: (event: "event" | "pageview" | "beforeSend", properties?: unknown) => void
  }
  interface VercelAnalyticsInput {
    mode?: "auto" | "development" | "production"
    debug?: boolean
  }
  interface VimeoFacadeProps {
    videoId: string | number
    title?: string
    ratio?: number
  }
  export function VimeoPlayer(props: VimeoFacadeProps & FacadeProps): ReactNode
  interface VimeoPlayerApi {
    Vimeo: {
      Player: new (element: string | Element, options?: Record<string, unknown>) => unknown
    }
  }
  type VimeoPlayerInput = Record<string, never>
  type WarmupStrategy = "preload" | "preconnect" | "dns-prefetch"
  interface XEmbedApi {
    twttr: {
      widgets: {
        load(element?: Element): void
        createTweet(
          tweetId: string,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
        createTimeline(
          source: Record<string, unknown>,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
      }
      ready(callback: (twttr: unknown) => void): void
    }
  }
  type XEmbedInput = Record<string, never>
  interface XPixelApi {
    twq: (command: "config" | "event", ...args: unknown[]) => void
  }
  interface XPixelInput {
    id: string
  }
  interface YouTubeFacadeProps {
    videoId: string
    title?: string
    playerVars?: Record<string, string | number>
    ratio?: number
    host?: string
  }
  export function YouTubePlayer(props: YouTubeFacadeProps & FacadeProps): ReactNode
  interface YoutubePlayerApi {
    YT: {
      Player: new (element: string | Element, options: Record<string, unknown>) => unknown
      loaded?: number
      ready?(callback: () => void): void
    }
  }
  type YoutubePlayerInput = Record<string, never>
  export function useScript<T = unknown>(
    input: string | ScriptInput,
    options?: UseScriptOptions<T>,
  ): UseScript<T, ScriptStatus>
  export function useScriptAhrefsAnalytics(
    input: AhrefsAnalyticsInput,
    options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
  ): UseScript<AhrefsAnalyticsApi, ScriptStatus>
  export function useScriptBingUet(
    input: BingUetInput,
    options?: ScriptRegistryOptions<BingUetApi>,
  ): UseScript<BingUetApi, ScriptStatus>
  export function useScriptBlueskyEmbed(
    input?: BlueskyEmbedInput,
    options?: ScriptRegistryOptions<BlueskyEmbedApi>,
  ): UseScript<BlueskyEmbedApi, ScriptStatus>
  export function useScriptCalendly(
    input?: CalendlyInput,
    options?: ScriptRegistryOptions<CalendlyApi>,
  ): UseScript<CalendlyApi, ScriptStatus>
  export function useScriptClarity(
    input: ClarityInput,
    options?: ScriptRegistryOptions<ClarityApi>,
  ): UseScript<ClarityApi, ScriptStatus>
  export function useScriptCloudflareWebAnalytics(
    input: CloudflareWebAnalyticsInput,
    options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
  ): UseScript<CloudflareWebAnalyticsApi, ScriptStatus>
  export function useScriptCrisp(
    input: CrispInput,
    options?: ScriptRegistryOptions<CrispApi>,
  ): UseScript<CrispApi, ScriptStatus>
  export function useScriptDatabuddy(
    input: DatabuddyInput,
    options?: ScriptRegistryOptions<DatabuddyApi>,
  ): UseScript<DatabuddyApi, ScriptStatus>
  export function useScriptEventPage(callback: (page: ScriptPage) => void): void
  export function useScriptFathomAnalytics(
    input: FathomAnalyticsInput,
    options?: ScriptRegistryOptions<FathomAnalyticsApi>,
  ): UseScript<FathomAnalyticsApi, ScriptStatus>
  export function useScriptGoogleAdsense(
    input: GoogleAdsenseInput,
    options?: ScriptRegistryOptions<GoogleAdsenseApi>,
  ): UseScript<GoogleAdsenseApi, ScriptStatus>
  export function useScriptGoogleAnalytics(
    input: GoogleAnalyticsInput,
    options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
  ): UseScript<GoogleAnalyticsApi, ScriptStatus>
  export function useScriptGoogleMaps(
    input: GoogleMapsInput,
    options?: ScriptRegistryOptions<GoogleMapsApi>,
  ): UseScript<GoogleMapsApi, ScriptStatus>
  export function useScriptGoogleRecaptcha(
    input: GoogleRecaptchaInput,
    options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
  ): UseScript<GoogleRecaptchaApi, ScriptStatus>
  export function useScriptGoogleSignIn(
    input: GoogleSignInInput,
    options?: ScriptRegistryOptions<GoogleSignInApi>,
  ): UseScript<GoogleSignInApi, ScriptStatus>
  export function useScriptGoogleTagManager(
    input: GoogleTagManagerInput,
    options?: ScriptRegistryOptions<GoogleTagManagerApi>,
  ): UseScript<GoogleTagManagerApi, ScriptStatus>
  export function useScriptHotjar(
    input: HotjarInput,
    options?: ScriptRegistryOptions<HotjarApi>,
  ): UseScript<HotjarApi, ScriptStatus>
  export function useScriptInstagramEmbed(
    input?: InstagramEmbedInput,
    options?: ScriptRegistryOptions<InstagramEmbedApi>,
  ): UseScript<InstagramEmbedApi, ScriptStatus>
  export function useScriptIntercom(
    input: IntercomInput,
    options?: ScriptRegistryOptions<IntercomApi>,
  ): UseScript<IntercomApi, ScriptStatus>
  export function useScriptLeaflet(
    input?: LeafletInput,
    options?: ScriptRegistryOptions<LeafletApi>,
  ): UseScript<LeafletApi, ScriptStatus>
  export function useScriptLemonSqueezy(
    input?: LemonSqueezyInput,
    options?: ScriptRegistryOptions<LemonSqueezyApi>,
  ): UseScript<LemonSqueezyApi, ScriptStatus>
  export function useScriptLinkedinInsight(
    input: LinkedinInsightInput,
    options?: ScriptRegistryOptions<LinkedinInsightApi>,
  ): UseScript<LinkedinInsightApi, ScriptStatus>
  export function useScriptMaplibre(
    input?: MaplibreInput,
    options?: ScriptRegistryOptions<MaplibreApi>,
  ): UseScript<MaplibreApi, ScriptStatus>
  export function useScriptMatomoAnalytics(
    input: MatomoAnalyticsInput,
    options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
  ): UseScript<MatomoAnalyticsApi, ScriptStatus>
  export function useScriptMetaPixel(
    input: MetaPixelInput,
    options?: ScriptRegistryOptions<MetaPixelApi>,
  ): UseScript<MetaPixelApi, ScriptStatus>
  export function useScriptMixpanel(
    input: MixpanelInput,
    options?: ScriptRegistryOptions<MixpanelApi>,
  ): UseScript<MixpanelApi, ScriptStatus>
  export function useScriptNpm(
    input: NpmInput,
    options?: ScriptRegistryOptions<NpmApi>,
  ): UseScript<NpmApi, ScriptStatus>
  export function useScriptPaypal(
    input: PaypalInput,
    options?: ScriptRegistryOptions<PaypalApi>,
  ): UseScript<PaypalApi, ScriptStatus>
  export function useScriptPlausibleAnalytics(
    input: PlausibleAnalyticsInput,
    options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
  ): UseScript<PlausibleAnalyticsApi, ScriptStatus>
  export function useScriptPosthog(
    input: PosthogInput,
    options?: ScriptRegistryOptions<PosthogApi>,
  ): UseScript<PosthogApi, ScriptStatus>
  export function useScriptRedditPixel(
    input: RedditPixelInput,
    options?: ScriptRegistryOptions<RedditPixelApi>,
  ): UseScript<RedditPixelApi, ScriptStatus>
  export function useScriptRybbit(
    input: RybbitInput,
    options?: ScriptRegistryOptions<RybbitApi>,
  ): UseScript<RybbitApi, ScriptStatus>
  export function useScriptSegment(
    input: SegmentInput,
    options?: ScriptRegistryOptions<SegmentApi>,
  ): UseScript<SegmentApi, ScriptStatus>
  export function useScriptSnapchatPixel(
    input: SnapchatPixelInput,
    options?: ScriptRegistryOptions<SnapchatPixelApi>,
  ): UseScript<SnapchatPixelApi, ScriptStatus>
  export function useScriptSpeedcurve(
    input: SpeedcurveInput,
    options?: ScriptRegistryOptions<SpeedcurveApi>,
  ): UseScript<SpeedcurveApi, ScriptStatus>
  export function useScriptStripe(
    input?: StripeInput,
    options?: ScriptRegistryOptions<StripeApi>,
  ): UseScript<StripeApi, ScriptStatus>
  export function useScriptTawk(
    input: TawkInput,
    options?: ScriptRegistryOptions<TawkApi>,
  ): UseScript<TawkApi, ScriptStatus>
  export function useScriptTiktokPixel(
    input: TiktokPixelInput,
    options?: ScriptRegistryOptions<TiktokPixelApi>,
  ): UseScript<TiktokPixelApi, ScriptStatus>
  export function useScriptTriggerConsent({
    consent,
    postConsentTrigger,
  }?: ScriptTriggerConsentOptions<boolean>): ScriptConsent
  export function useScriptTriggerElement({
    trigger,
    el,
  }: ScriptTriggerElementOptions<RefObject<Element | null>>): Promise<void>
  export function useScriptTriggerIdleTimeout(options?: ScriptTriggerIdleTimeoutOptions): Promise<void>
  export function useScriptTriggerInteraction(options?: ScriptTriggerInteractionOptions): Promise<void>
  export function useScriptUmamiAnalytics(
    input: UmamiAnalyticsInput,
    options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
  ): UseScript<UmamiAnalyticsApi, ScriptStatus>
  export function useScriptUsercentrics(
    input: UsercentricsInput,
    options?: ScriptRegistryOptions<UsercentricsApi>,
  ): UseScript<UsercentricsApi, ScriptStatus>
  export function useScriptVercelAnalytics(
    input?: VercelAnalyticsInput,
    options?: ScriptRegistryOptions<VercelAnalyticsApi>,
  ): UseScript<VercelAnalyticsApi, ScriptStatus>
  export function useScriptVimeoPlayer(
    input?: VimeoPlayerInput,
    options?: ScriptRegistryOptions<VimeoPlayerApi>,
  ): UseScript<VimeoPlayerApi, ScriptStatus>
  export function useScriptXEmbed(
    input?: XEmbedInput,
    options?: ScriptRegistryOptions<XEmbedApi>,
  ): UseScript<XEmbedApi, ScriptStatus>
  export function useScriptXPixel(
    input: XPixelInput,
    options?: ScriptRegistryOptions<XPixelApi>,
  ): UseScript<XPixelApi, ScriptStatus>
  export function useScriptYoutubePlayer(
    input?: YoutubePlayerInput,
    options?: ScriptRegistryOptions<YoutubePlayerApi>,
  ): UseScript<YoutubePlayerApi, ScriptStatus>
  export function useScripts(): UseScripts<ScriptStatus>
}

// @hamur/scripts/vue
declare module "@hamur/scripts/vue" {
  type AhrefsAnalyticsApi = Record<string, never>
  interface AhrefsAnalyticsInput {
    key: string
  }
  interface BingUetApi {
    uetq: {
      push(command: string, ...args: unknown[]): void
    }
  }
  interface BingUetInput {
    id: string | number
  }
  type BlueskyEmbedApi = Record<string, never>
  type BlueskyEmbedInput = Record<string, never>
  interface CalendlyApi {
    Calendly: {
      initInlineWidget(options: {
        url: string
        parentElement: Element
        prefill?: Record<string, unknown>
        utm?: Record<string, string>
      }): void
      initPopupWidget(options: { url: string; prefill?: Record<string, unknown>; utm?: Record<string, string> }): void
      initBadgeWidget(options: {
        url: string
        text: string
        color: string
        textColor: string
        branding?: boolean
      }): void
      showPopupWidget(url: string): void
      closePopupWidget(): void
    }
  }
  type CalendlyInput = Record<string, never>
  interface ClarityApi {
    clarity: (command: "set" | "event" | "identify" | "consent" | "upgrade", ...args: unknown[]) => void
  }
  interface ClarityInput {
    id: string
  }
  interface CloudflareWebAnalyticsApi {
    __cfBeacon: {
      token: string
      spa?: boolean
    }
  }
  interface CloudflareWebAnalyticsInput {
    token: string
    spa?: boolean
  }
  interface CrispApi {
    $crisp: {
      push(command: unknown[]): void
    }
  }
  export const CrispFacade: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      trigger: {
        type: PropType<FacadeTriggerName | Promise<void>>
      }
      websiteId: {
        type: StringConstructor
        required: true
      }
    }>,
    () => VNodeChild,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        trigger: {
          type: PropType<FacadeTriggerName | Promise<void>>
        }
        websiteId: {
          type: StringConstructor
          required: true
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  interface CrispInput {
    id: string
  }
  interface DatabuddyApi {
    databuddy: {
      track(event: string, properties?: Record<string, unknown>): void
      screenView(properties?: Record<string, unknown>): void
    }
  }
  interface DatabuddyInput {
    clientId: string
  }
  type FacadeTriggerName = "click" | "visible" | "mouseover"
  interface FathomAnalyticsApi {
    fathom: {
      trackPageview(options?: { url?: string; referrer?: string }): void
      trackEvent(
        name: string,
        options?: {
          _value?: number
        },
      ): void
      blockTrackingForMe(): void
      enableTrackingForMe(): void
    }
  }
  interface FathomAnalyticsInput {
    site: string
    spa?: "auto" | "history" | "hash"
    honorDNT?: boolean
  }
  interface Fbq {
    (command: "init", pixelId: string, userData?: Record<string, unknown>): void
    (command: "track", event: string, parameters?: Record<string, unknown>): void
    (command: "trackCustom", event: string, parameters?: Record<string, unknown>): void
    (command: "consent", action: "grant" | "revoke"): void
  }
  interface GoogleAdsenseApi {
    adsbygoogle: {
      push(parameters: Record<string, unknown>): number
    }
  }
  interface GoogleAdsenseInput {
    client: string
  }
  export const GoogleAnalytics: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      id: {
        type: StringConstructor
        required: true
      }
      trigger: {
        type: PropType<ScriptTrigger>
      }
    }>,
    () => null,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        id: {
          type: StringConstructor
          required: true
        }
        trigger: {
          type: PropType<ScriptTrigger>
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  interface GoogleAnalyticsApi {
    gtag: Gtag
    dataLayer: unknown[]
  }
  interface GoogleAnalyticsInput {
    id: string
    l?: string
  }
  export const GoogleMaps: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      trigger: {
        type: PropType<FacadeTriggerName | Promise<void>>
      }
      apiKey: {
        type: StringConstructor
        required: true
      }
      center: {
        type: PropType<MapsFacadeProps["center"]>
        required: true
      }
      zoom: {
        type: NumberConstructor
        required: true
      }
      markers: {
        type: PropType<MapsFacadeProps["markers"]>
      }
      ratio: {
        type: NumberConstructor
      }
    }>,
    () => VNodeChild,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        trigger: {
          type: PropType<FacadeTriggerName | Promise<void>>
        }
        apiKey: {
          type: StringConstructor
          required: true
        }
        center: {
          type: PropType<MapsFacadeProps["center"]>
          required: true
        }
        zoom: {
          type: NumberConstructor
          required: true
        }
        markers: {
          type: PropType<MapsFacadeProps["markers"]>
        }
        ratio: {
          type: NumberConstructor
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  interface GoogleMapsApi {
    maps: {
      importLibrary(name: string): Promise<unknown>
    } & Record<string, unknown>
  }
  interface GoogleMapsInput {
    apiKey: string
    libraries?: string[]
    language?: string
    region?: string
  }
  interface GoogleRecaptchaApi {
    grecaptcha: {
      ready(callback: () => void): void
      execute(
        siteKey: string,
        options: {
          action: string
        },
      ): Promise<string>
      render(container: string | Element, parameters: Record<string, unknown>): number
      getResponse(widgetId?: number): string
      reset(widgetId?: number): void
    }
  }
  interface GoogleRecaptchaInput {
    siteKey: string
    version?: "v2" | "v3"
    hl?: string
  }
  interface GoogleSignInApi {
    google: {
      accounts: {
        id: {
          initialize(
            config: {
              callback?: (response: { credential: string; select_by: string }) => void
              client_id?: string
            } & Record<string, unknown>,
          ): void
          renderButton(parent: Element, options: Record<string, unknown>): void
          prompt(listener?: (notification: unknown) => void): void
          cancel(): void
          disableAutoSelect(): void
          revoke(hint: string, done?: (response: unknown) => void): void
        }
      }
    }
  }
  interface GoogleSignInInput {
    clientId: string
  }
  export const GoogleTagManager: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      id: {
        type: StringConstructor
        required: true
      }
      trigger: {
        type: PropType<ScriptTrigger>
      }
    }>,
    () => null,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        id: {
          type: StringConstructor
          required: true
        }
        trigger: {
          type: PropType<ScriptTrigger>
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  interface GoogleTagManagerApi {
    dataLayer: unknown[]
  }
  interface GoogleTagManagerInput {
    id: string
    l?: string
    auth?: string
    preview?: string
  }
  interface Gtag {
    (command: "js", date: Date): void
    (command: "config", targetId: string, params?: Record<string, unknown>): void
    (command: "event", name: string, params?: Record<string, unknown>): void
    (command: "set", params: Record<string, unknown>): void
    (command: "consent", mode: "default" | "update", params: Record<string, "granted" | "denied">): void
    (command: "get", targetId: string, field: string, callback: (value: unknown) => void): void
  }
  interface HamurScripts {}
  interface HotjarApi {
    hj: (command: "event" | "identify" | "stateChange", ...args: unknown[]) => void
  }
  interface HotjarInput {
    id: string | number
    sv?: number
  }
  interface InstagramEmbedApi {
    instgrm: {
      Embeds: {
        process(): void
      }
    }
  }
  type InstagramEmbedInput = Record<string, never>
  interface IntercomApi {
    Intercom: (
      command: "boot" | "update" | "show" | "hide" | "shutdown" | "showNewMessage" | "trackEvent" | "onShow" | "onHide",
      ...args: unknown[]
    ) => unknown
  }
  export const IntercomFacade: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      trigger: {
        type: PropType<FacadeTriggerName | Promise<void>>
      }
      appId: {
        type: StringConstructor
        required: true
      }
    }>,
    () => VNodeChild,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        trigger: {
          type: PropType<FacadeTriggerName | Promise<void>>
        }
        appId: {
          type: StringConstructor
          required: true
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  interface IntercomInput {
    appId: string
    apiBase?: string
  }
  interface LatLng {
    lat: number
    lng: number
  }
  interface LeafletApi {
    L: Record<string, any> & {
      map(element: string | Element, options?: Record<string, unknown>): unknown
    }
  }
  interface LeafletInput {
    version?: string
  }
  interface LemonSqueezyApi {
    createLemonSqueezy(): void
    LemonSqueezy: {
      Setup(options: { eventHandler?: (event: { event: string; data?: unknown }) => void }): void
      Refresh(): void
      Url: {
        Open(url: string): void
        Close(): void
      }
    }
  }
  type LemonSqueezyInput = Record<string, never>
  interface LinkedinInsightApi {
    lintrk: (
      command: "track",
      parameters: {
        conversion_id: number
      },
    ) => void
  }
  interface LinkedinInsightInput {
    id: string | number
  }
  interface MaplibreApi {
    maplibregl: Record<string, any> & {
      Map: new (options: Record<string, unknown>) => unknown
    }
  }
  interface MaplibreInput {
    version?: string
  }
  interface MapsFacadeProps {
    apiKey: string
    center: LatLng
    zoom: number
    markers?: LatLng[]
    ratio?: number
  }
  interface MatomoAnalyticsApi {
    _paq: {
      push(command: unknown[]): void
    }
  }
  interface MatomoAnalyticsInput {
    matomoUrl: string
    siteId: string | number
    trackerUrl?: string
  }
  interface MetaPixelApi {
    fbq: Fbq
  }
  interface MetaPixelInput {
    id: string | number
  }
  interface MixpanelApi {
    mixpanel: {
      track(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string): void
      reset(): void
      register(properties: Record<string, unknown>): void
      people: {
        set(properties: Record<string, unknown>): void
      }
      opt_in_tracking(): void
      opt_out_tracking(): void
    }
  }
  interface MixpanelInput {
    token: string
    apiHost?: string
  }
  type NpmApi = Record<string, unknown>
  interface NpmInput {
    packageName: string
    file?: string
    version?: string
    registry?: "jsdelivr" | "unpkg" | "cdnjs"
  }
  interface PaypalApi {
    paypal: {
      Buttons(options: Record<string, unknown>): {
        render(container: string | Element): Promise<void>
        isEligible(): boolean
      }
    } & Record<string, unknown>
  }
  interface PaypalInput {
    clientId: string
    currency?: string
    components?: string[]
  }
  interface PlausibleAnalyticsApi {
    plausible: (event: string, options?: PlausibleEventOptions) => void
  }
  interface PlausibleAnalyticsInput {
    domain: string
    extensions?: string[]
    apiHost?: string
  }
  interface PlausibleEventOptions {
    props?: Record<string, string | number | boolean>
    revenue?: {
      currency: string
      amount: number
    }
    u?: string
    callback?: () => void
  }
  type PostConsentTrigger = "onIdle" | Promise<unknown>
  interface PosthogApi {
    posthog: {
      capture(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string, properties?: Record<string, unknown>): void
      reset(): void
      register(properties: Record<string, unknown>): void
      isFeatureEnabled(flag: string): boolean | undefined
      getFeatureFlag(flag: string): boolean | string | undefined
      opt_in_capturing(): void
      opt_out_capturing(): void
    }
  }
  interface PosthogInput {
    apiKey: string
    region?: "us" | "eu"
    apiHost?: string
    config?: Record<string, unknown>
  }
  interface RedditPixelApi {
    rdt: (command: "init" | "track" | "disableFirstPartyCookies", ...args: unknown[]) => void
  }
  interface RedditPixelInput {
    id: string
  }
  interface RybbitApi {
    rybbit: {
      pageview(): void
      event(name: string, properties?: Record<string, unknown>): void
      identify(userId: string): void
      clearUserId(): void
    }
  }
  interface RybbitInput {
    siteId: string | number
    host?: string
  }
  export const Script: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      src: {
        type: StringConstructor
        required: true
      }
      trigger: {
        type: PropType<ScriptTrigger>
      }
      async: {
        type: BooleanConstructor
        default: undefined
      }
      defer: {
        type: BooleanConstructor
        default: undefined
      }
      type: {
        type: StringConstructor
      }
      nomodule: {
        type: BooleanConstructor
        default: undefined
      }
      integrity: {
        type: StringConstructor
      }
      crossorigin: {
        type: PropType<ScriptInput["crossorigin"]>
        default: undefined
      }
      referrerpolicy: {
        type: PropType<ReferrerPolicy>
      }
      onLoad: {
        type: PropType<ScriptProps["onLoad"]>
      }
      onReady: {
        type: PropType<ScriptProps["onReady"]>
      }
      onError: {
        type: PropType<ScriptProps["onError"]>
      }
    }>,
    () => null,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        src: {
          type: StringConstructor
          required: true
        }
        trigger: {
          type: PropType<ScriptTrigger>
        }
        async: {
          type: BooleanConstructor
          default: undefined
        }
        defer: {
          type: BooleanConstructor
          default: undefined
        }
        type: {
          type: StringConstructor
        }
        nomodule: {
          type: BooleanConstructor
          default: undefined
        }
        integrity: {
          type: StringConstructor
        }
        crossorigin: {
          type: PropType<ScriptInput["crossorigin"]>
          default: undefined
        }
        referrerpolicy: {
          type: PropType<ReferrerPolicy>
        }
        onLoad: {
          type: PropType<ScriptProps["onLoad"]>
        }
        onReady: {
          type: PropType<ScriptProps["onReady"]>
        }
        onError: {
          type: PropType<ScriptProps["onError"]>
        }
      }>
    > &
      Readonly<{}>,
    {
      async: boolean
      defer: boolean
      nomodule: boolean
      crossorigin: "anonymous" | "use-credentials" | false | undefined
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  interface ScriptActions<T = unknown> {
    load(): Promise<T | undefined>
    remove(): boolean
    reload(): Promise<T | undefined>
    onLoaded(callback: (value: T | undefined) => void): () => void
    onError(callback: (error: Error) => void): () => void
    warmup(strategy: WarmupStrategy): void
    dispose(): void
  }
  interface ScriptConsent extends Promise<void> {
    accept(categories?: true | Record<string, boolean>): void
    revoke(): void
    for(category: string): Promise<void>
  }
  type ScriptElementTrigger = "visible" | "mouseover" | string[]
  interface ScriptInput {
    src: string
    async?: boolean
    defer?: boolean
    type?: string
    nomodule?: boolean
    integrity?: string
    crossorigin?: "anonymous" | "use-credentials" | false
    referrerpolicy?: ReferrerPolicy
    key?: string
    [data: `data-${string}`]: string
  }
  interface ScriptPage {
    title: string
    path: string
  }
  export interface ScriptProps<T = unknown> extends Omit<ScriptInput, "src"> {
    src: string
    trigger?: ScriptTrigger
    onLoad?: (value: T | undefined) => void
    onReady?: (value: T | undefined) => void
    onError?: (error: Error) => void
  }
  type ScriptRegistryOptions<T = unknown> = Omit<UseScriptOptions<T>, "use">
  type ScriptStatus = "awaitingLoad" | "loading" | "loaded" | "error" | "removed"
  type ScriptTrigger = "client" | "server" | "manual" | Promise<unknown>
  interface ScriptTriggerConsentOptions<Consent = never> {
    consent?: Promise<boolean> | Consent
    postConsentTrigger?: PostConsentTrigger
  }
  interface ScriptTriggerElementOptions<El> {
    trigger: ScriptElementTrigger
    el: El
  }
  interface ScriptTriggerIdleTimeoutOptions {
    timeout?: number
  }
  interface ScriptTriggerInteractionOptions<Target = EventTarget> {
    events?: string[]
    target?: Target
  }
  interface SegmentApi {
    analytics: {
      track(event: string, properties?: Record<string, unknown>): void
      page(name?: string, properties?: Record<string, unknown>): void
      identify(userId: string, traits?: Record<string, unknown>): void
      group(groupId: string, traits?: Record<string, unknown>): void
      alias(userId: string, previousId?: string): void
      reset(): void
    }
  }
  interface SegmentInput {
    writeKey: string
  }
  interface SnapchatPixelApi {
    snaptr: (command: "init" | "track", ...args: unknown[]) => void
  }
  interface SnapchatPixelInput {
    id: string
  }
  interface SpeedcurveApi {
    LUX: {
      send(): void
      init(): void
      addData(name: string, value: string | number | boolean): void
      mark(name: string): void
      measure(name: string, start?: string, end?: string): void
      label?: string
    }
  }
  interface SpeedcurveInput {
    id: string | number
  }
  interface StripeApi {
    Stripe: (publishableKey: string, options?: Record<string, unknown>) => unknown
  }
  type StripeInput = Record<string, never>
  interface TawkApi {
    Tawk_API: {
      maximize(): void
      minimize(): void
      toggle(): void
      popup(): void
      showWidget(): void
      hideWidget(): void
      toggleVisibility(): void
      setAttributes(attributes: Record<string, unknown>, callback?: (error?: unknown) => void): void
      addEvent(name: string, metadata?: Record<string, unknown>, callback?: (error?: unknown) => void): void
      onLoad?: () => void
    }
  }
  interface TawkInput {
    propertyId: string
    widgetId: string
  }
  interface TiktokPixelApi {
    ttq: {
      page(): void
      track(event: string, parameters?: Record<string, unknown>): void
      identify(parameters: Record<string, unknown>): void
      holdConsent(): void
      grantConsent(): void
      revokeConsent(): void
    }
  }
  interface TiktokPixelInput {
    id: string
  }
  interface UmamiAnalyticsApi {
    umami: {
      track(event?: string | Record<string, unknown>, data?: Record<string, unknown>): void
      identify(id: string | Record<string, unknown>, data?: Record<string, unknown>): void
    }
  }
  interface UmamiAnalyticsInput {
    websiteId: string
    hostUrl?: string
    domains?: string[]
  }
  type UseScript<T, S> = ScriptActions<T> & {
    readonly status: S
    readonly proxy: T
  }
  interface UseScriptOptions<T = unknown> {
    trigger?: ScriptTrigger
    use?: () => T | undefined
    warmupStrategy?: false | WarmupStrategy
  }
  type UseScripts<S> = {
    readonly [Name in keyof HamurScripts]?: UseScript<HamurScripts[Name], S>
  }
  interface UsercentricsApi {
    UC_UI: {
      isInitialized(): boolean
      showFirstLayer(): Promise<void>
      showSecondLayer(): Promise<void>
      acceptAllConsents(): Promise<void>
      denyAllConsents(): Promise<void>
      closeCMP(): void
    }
  }
  interface UsercentricsInput {
    id: string
  }
  interface VercelAnalyticsApi {
    va: (event: "event" | "pageview" | "beforeSend", properties?: unknown) => void
  }
  interface VercelAnalyticsInput {
    mode?: "auto" | "development" | "production"
    debug?: boolean
  }
  export const VimeoPlayer: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      trigger: {
        type: PropType<FacadeTriggerName | Promise<void>>
      }
      videoId: {
        type: PropType<string | number>
        required: true
      }
      title: {
        type: StringConstructor
      }
      ratio: {
        type: NumberConstructor
      }
    }>,
    () => VNodeChild,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        trigger: {
          type: PropType<FacadeTriggerName | Promise<void>>
        }
        videoId: {
          type: PropType<string | number>
          required: true
        }
        title: {
          type: StringConstructor
        }
        ratio: {
          type: NumberConstructor
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  interface VimeoPlayerApi {
    Vimeo: {
      Player: new (element: string | Element, options?: Record<string, unknown>) => unknown
    }
  }
  type VimeoPlayerInput = Record<string, never>
  type WarmupStrategy = "preload" | "preconnect" | "dns-prefetch"
  interface XEmbedApi {
    twttr: {
      widgets: {
        load(element?: Element): void
        createTweet(
          tweetId: string,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
        createTimeline(
          source: Record<string, unknown>,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
      }
      ready(callback: (twttr: unknown) => void): void
    }
  }
  type XEmbedInput = Record<string, never>
  interface XPixelApi {
    twq: (command: "config" | "event", ...args: unknown[]) => void
  }
  interface XPixelInput {
    id: string
  }
  export const YouTubePlayer: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      trigger: {
        type: PropType<FacadeTriggerName | Promise<void>>
      }
      videoId: {
        type: StringConstructor
        required: true
      }
      title: {
        type: StringConstructor
      }
      playerVars: {
        type: PropType<Record<string, string | number>>
      }
      ratio: {
        type: NumberConstructor
      }
      host: {
        type: StringConstructor
      }
    }>,
    () => VNodeChild,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        trigger: {
          type: PropType<FacadeTriggerName | Promise<void>>
        }
        videoId: {
          type: StringConstructor
          required: true
        }
        title: {
          type: StringConstructor
        }
        playerVars: {
          type: PropType<Record<string, string | number>>
        }
        ratio: {
          type: NumberConstructor
        }
        host: {
          type: StringConstructor
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  interface YoutubePlayerApi {
    YT: {
      Player: new (element: string | Element, options: Record<string, unknown>) => unknown
      loaded?: number
      ready?(callback: () => void): void
    }
  }
  type YoutubePlayerInput = Record<string, never>
  export function useScript<T = unknown>(
    input: string | ScriptInput,
    options?: UseScriptOptions<T>,
  ): UseScript<T, Readonly<Ref<ScriptStatus>>>
  export function useScriptAhrefsAnalytics(
    input: AhrefsAnalyticsInput,
    options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
  ): UseScript<AhrefsAnalyticsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptBingUet(
    input: BingUetInput,
    options?: ScriptRegistryOptions<BingUetApi>,
  ): UseScript<BingUetApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptBlueskyEmbed(
    input?: BlueskyEmbedInput,
    options?: ScriptRegistryOptions<BlueskyEmbedApi>,
  ): UseScript<BlueskyEmbedApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptCalendly(
    input?: CalendlyInput,
    options?: ScriptRegistryOptions<CalendlyApi>,
  ): UseScript<CalendlyApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptClarity(
    input: ClarityInput,
    options?: ScriptRegistryOptions<ClarityApi>,
  ): UseScript<ClarityApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptCloudflareWebAnalytics(
    input: CloudflareWebAnalyticsInput,
    options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
  ): UseScript<CloudflareWebAnalyticsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptCrisp(
    input: CrispInput,
    options?: ScriptRegistryOptions<CrispApi>,
  ): UseScript<CrispApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptDatabuddy(
    input: DatabuddyInput,
    options?: ScriptRegistryOptions<DatabuddyApi>,
  ): UseScript<DatabuddyApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptEventPage(callback: (page: ScriptPage) => void): void
  export function useScriptFathomAnalytics(
    input: FathomAnalyticsInput,
    options?: ScriptRegistryOptions<FathomAnalyticsApi>,
  ): UseScript<FathomAnalyticsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptGoogleAdsense(
    input: GoogleAdsenseInput,
    options?: ScriptRegistryOptions<GoogleAdsenseApi>,
  ): UseScript<GoogleAdsenseApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptGoogleAnalytics(
    input: GoogleAnalyticsInput,
    options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
  ): UseScript<GoogleAnalyticsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptGoogleMaps(
    input: GoogleMapsInput,
    options?: ScriptRegistryOptions<GoogleMapsApi>,
  ): UseScript<GoogleMapsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptGoogleRecaptcha(
    input: GoogleRecaptchaInput,
    options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
  ): UseScript<GoogleRecaptchaApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptGoogleSignIn(
    input: GoogleSignInInput,
    options?: ScriptRegistryOptions<GoogleSignInApi>,
  ): UseScript<GoogleSignInApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptGoogleTagManager(
    input: GoogleTagManagerInput,
    options?: ScriptRegistryOptions<GoogleTagManagerApi>,
  ): UseScript<GoogleTagManagerApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptHotjar(
    input: HotjarInput,
    options?: ScriptRegistryOptions<HotjarApi>,
  ): UseScript<HotjarApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptInstagramEmbed(
    input?: InstagramEmbedInput,
    options?: ScriptRegistryOptions<InstagramEmbedApi>,
  ): UseScript<InstagramEmbedApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptIntercom(
    input: IntercomInput,
    options?: ScriptRegistryOptions<IntercomApi>,
  ): UseScript<IntercomApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptLeaflet(
    input?: LeafletInput,
    options?: ScriptRegistryOptions<LeafletApi>,
  ): UseScript<LeafletApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptLemonSqueezy(
    input?: LemonSqueezyInput,
    options?: ScriptRegistryOptions<LemonSqueezyApi>,
  ): UseScript<LemonSqueezyApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptLinkedinInsight(
    input: LinkedinInsightInput,
    options?: ScriptRegistryOptions<LinkedinInsightApi>,
  ): UseScript<LinkedinInsightApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptMaplibre(
    input?: MaplibreInput,
    options?: ScriptRegistryOptions<MaplibreApi>,
  ): UseScript<MaplibreApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptMatomoAnalytics(
    input: MatomoAnalyticsInput,
    options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
  ): UseScript<MatomoAnalyticsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptMetaPixel(
    input: MetaPixelInput,
    options?: ScriptRegistryOptions<MetaPixelApi>,
  ): UseScript<MetaPixelApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptMixpanel(
    input: MixpanelInput,
    options?: ScriptRegistryOptions<MixpanelApi>,
  ): UseScript<MixpanelApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptNpm(
    input: NpmInput,
    options?: ScriptRegistryOptions<NpmApi>,
  ): UseScript<NpmApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptPaypal(
    input: PaypalInput,
    options?: ScriptRegistryOptions<PaypalApi>,
  ): UseScript<PaypalApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptPlausibleAnalytics(
    input: PlausibleAnalyticsInput,
    options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
  ): UseScript<PlausibleAnalyticsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptPosthog(
    input: PosthogInput,
    options?: ScriptRegistryOptions<PosthogApi>,
  ): UseScript<PosthogApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptRedditPixel(
    input: RedditPixelInput,
    options?: ScriptRegistryOptions<RedditPixelApi>,
  ): UseScript<RedditPixelApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptRybbit(
    input: RybbitInput,
    options?: ScriptRegistryOptions<RybbitApi>,
  ): UseScript<RybbitApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptSegment(
    input: SegmentInput,
    options?: ScriptRegistryOptions<SegmentApi>,
  ): UseScript<SegmentApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptSnapchatPixel(
    input: SnapchatPixelInput,
    options?: ScriptRegistryOptions<SnapchatPixelApi>,
  ): UseScript<SnapchatPixelApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptSpeedcurve(
    input: SpeedcurveInput,
    options?: ScriptRegistryOptions<SpeedcurveApi>,
  ): UseScript<SpeedcurveApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptStripe(
    input?: StripeInput,
    options?: ScriptRegistryOptions<StripeApi>,
  ): UseScript<StripeApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptTawk(
    input: TawkInput,
    options?: ScriptRegistryOptions<TawkApi>,
  ): UseScript<TawkApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptTiktokPixel(
    input: TiktokPixelInput,
    options?: ScriptRegistryOptions<TiktokPixelApi>,
  ): UseScript<TiktokPixelApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptTriggerConsent({
    consent,
    postConsentTrigger,
  }?: ScriptTriggerConsentOptions<Readonly<Ref<boolean>>>): ScriptConsent
  export function useScriptTriggerElement({
    trigger,
    el,
  }: ScriptTriggerElementOptions<Readonly<Ref<Element | null | undefined>>>): Promise<void>
  export function useScriptTriggerIdleTimeout(options?: ScriptTriggerIdleTimeoutOptions): Promise<void>
  export function useScriptTriggerInteraction({ events, target }?: ScriptTriggerInteractionOptions): Promise<void>
  export function useScriptUmamiAnalytics(
    input: UmamiAnalyticsInput,
    options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
  ): UseScript<UmamiAnalyticsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptUsercentrics(
    input: UsercentricsInput,
    options?: ScriptRegistryOptions<UsercentricsApi>,
  ): UseScript<UsercentricsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptVercelAnalytics(
    input?: VercelAnalyticsInput,
    options?: ScriptRegistryOptions<VercelAnalyticsApi>,
  ): UseScript<VercelAnalyticsApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptVimeoPlayer(
    input?: VimeoPlayerInput,
    options?: ScriptRegistryOptions<VimeoPlayerApi>,
  ): UseScript<VimeoPlayerApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptXEmbed(
    input?: XEmbedInput,
    options?: ScriptRegistryOptions<XEmbedApi>,
  ): UseScript<XEmbedApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptXPixel(
    input: XPixelInput,
    options?: ScriptRegistryOptions<XPixelApi>,
  ): UseScript<XPixelApi, Readonly<Ref<ScriptStatus>>>
  export function useScriptYoutubePlayer(
    input?: YoutubePlayerInput,
    options?: ScriptRegistryOptions<YoutubePlayerApi>,
  ): UseScript<YoutubePlayerApi, Readonly<Ref<ScriptStatus>>>
  export function useScripts(): UseScripts<Readonly<Ref<ScriptStatus>>>
}

// @hamur/scripts/preact
declare module "@hamur/scripts/preact" {
  type AhrefsAnalyticsApi = Record<string, never>
  interface AhrefsAnalyticsInput {
    key: string
  }
  interface BingUetApi {
    uetq: {
      push(command: string, ...args: unknown[]): void
    }
  }
  interface BingUetInput {
    id: string | number
  }
  type BlueskyEmbedApi = Record<string, never>
  type BlueskyEmbedInput = Record<string, never>
  interface CalendlyApi {
    Calendly: {
      initInlineWidget(options: {
        url: string
        parentElement: Element
        prefill?: Record<string, unknown>
        utm?: Record<string, string>
      }): void
      initPopupWidget(options: { url: string; prefill?: Record<string, unknown>; utm?: Record<string, string> }): void
      initBadgeWidget(options: {
        url: string
        text: string
        color: string
        textColor: string
        branding?: boolean
      }): void
      showPopupWidget(url: string): void
      closePopupWidget(): void
    }
  }
  type CalendlyInput = Record<string, never>
  interface ClarityApi {
    clarity: (command: "set" | "event" | "identify" | "consent" | "upgrade", ...args: unknown[]) => void
  }
  interface ClarityInput {
    id: string
  }
  interface CloudflareWebAnalyticsApi {
    __cfBeacon: {
      token: string
      spa?: boolean
    }
  }
  interface CloudflareWebAnalyticsInput {
    token: string
    spa?: boolean
  }
  interface CrispApi {
    $crisp: {
      push(command: unknown[]): void
    }
  }
  export function CrispFacade(props: CrispFacadeProps & FacadeProps): ComponentChildren
  interface CrispFacadeProps {
    websiteId: string
  }
  interface CrispInput {
    id: string
  }
  interface DatabuddyApi {
    databuddy: {
      track(event: string, properties?: Record<string, unknown>): void
      screenView(properties?: Record<string, unknown>): void
    }
  }
  interface DatabuddyInput {
    clientId: string
  }
  export interface FacadeProps {
    trigger?: FacadeTriggerName | Promise<void>
    children?: ComponentChildren
    loading?: ComponentChildren
    error?: ComponentChildren
  }
  type FacadeTriggerName = "click" | "visible" | "mouseover"
  interface FathomAnalyticsApi {
    fathom: {
      trackPageview(options?: { url?: string; referrer?: string }): void
      trackEvent(
        name: string,
        options?: {
          _value?: number
        },
      ): void
      blockTrackingForMe(): void
      enableTrackingForMe(): void
    }
  }
  interface FathomAnalyticsInput {
    site: string
    spa?: "auto" | "history" | "hash"
    honorDNT?: boolean
  }
  interface Fbq {
    (command: "init", pixelId: string, userData?: Record<string, unknown>): void
    (command: "track", event: string, parameters?: Record<string, unknown>): void
    (command: "trackCustom", event: string, parameters?: Record<string, unknown>): void
    (command: "consent", action: "grant" | "revoke"): void
  }
  interface GoogleAdsenseApi {
    adsbygoogle: {
      push(parameters: Record<string, unknown>): number
    }
  }
  interface GoogleAdsenseInput {
    client: string
  }
  export function GoogleAnalytics({ id, trigger }: GoogleAnalyticsProps): null
  interface GoogleAnalyticsApi {
    gtag: Gtag
    dataLayer: unknown[]
  }
  interface GoogleAnalyticsInput {
    id: string
    l?: string
  }
  export interface GoogleAnalyticsProps {
    id: string
    trigger?: ScriptTrigger
  }
  export function GoogleMaps(props: MapsFacadeProps & FacadeProps): ComponentChildren
  interface GoogleMapsApi {
    maps: {
      importLibrary(name: string): Promise<unknown>
    } & Record<string, unknown>
  }
  interface GoogleMapsInput {
    apiKey: string
    libraries?: string[]
    language?: string
    region?: string
  }
  interface GoogleRecaptchaApi {
    grecaptcha: {
      ready(callback: () => void): void
      execute(
        siteKey: string,
        options: {
          action: string
        },
      ): Promise<string>
      render(container: string | Element, parameters: Record<string, unknown>): number
      getResponse(widgetId?: number): string
      reset(widgetId?: number): void
    }
  }
  interface GoogleRecaptchaInput {
    siteKey: string
    version?: "v2" | "v3"
    hl?: string
  }
  interface GoogleSignInApi {
    google: {
      accounts: {
        id: {
          initialize(
            config: {
              callback?: (response: { credential: string; select_by: string }) => void
              client_id?: string
            } & Record<string, unknown>,
          ): void
          renderButton(parent: Element, options: Record<string, unknown>): void
          prompt(listener?: (notification: unknown) => void): void
          cancel(): void
          disableAutoSelect(): void
          revoke(hint: string, done?: (response: unknown) => void): void
        }
      }
    }
  }
  interface GoogleSignInInput {
    clientId: string
  }
  export function GoogleTagManager({ id, trigger }: GoogleTagManagerProps): null
  interface GoogleTagManagerApi {
    dataLayer: unknown[]
  }
  interface GoogleTagManagerInput {
    id: string
    l?: string
    auth?: string
    preview?: string
  }
  export interface GoogleTagManagerProps {
    id: string
    trigger?: ScriptTrigger
  }
  interface Gtag {
    (command: "js", date: Date): void
    (command: "config", targetId: string, params?: Record<string, unknown>): void
    (command: "event", name: string, params?: Record<string, unknown>): void
    (command: "set", params: Record<string, unknown>): void
    (command: "consent", mode: "default" | "update", params: Record<string, "granted" | "denied">): void
    (command: "get", targetId: string, field: string, callback: (value: unknown) => void): void
  }
  interface HamurScripts {}
  interface HotjarApi {
    hj: (command: "event" | "identify" | "stateChange", ...args: unknown[]) => void
  }
  interface HotjarInput {
    id: string | number
    sv?: number
  }
  interface InstagramEmbedApi {
    instgrm: {
      Embeds: {
        process(): void
      }
    }
  }
  type InstagramEmbedInput = Record<string, never>
  interface IntercomApi {
    Intercom: (
      command: "boot" | "update" | "show" | "hide" | "shutdown" | "showNewMessage" | "trackEvent" | "onShow" | "onHide",
      ...args: unknown[]
    ) => unknown
  }
  export function IntercomFacade(props: IntercomFacadeProps & FacadeProps): ComponentChildren
  interface IntercomFacadeProps {
    appId: string
  }
  interface IntercomInput {
    appId: string
    apiBase?: string
  }
  interface LatLng {
    lat: number
    lng: number
  }
  interface LeafletApi {
    L: Record<string, any> & {
      map(element: string | Element, options?: Record<string, unknown>): unknown
    }
  }
  interface LeafletInput {
    version?: string
  }
  interface LemonSqueezyApi {
    createLemonSqueezy(): void
    LemonSqueezy: {
      Setup(options: { eventHandler?: (event: { event: string; data?: unknown }) => void }): void
      Refresh(): void
      Url: {
        Open(url: string): void
        Close(): void
      }
    }
  }
  type LemonSqueezyInput = Record<string, never>
  interface LinkedinInsightApi {
    lintrk: (
      command: "track",
      parameters: {
        conversion_id: number
      },
    ) => void
  }
  interface LinkedinInsightInput {
    id: string | number
  }
  interface MaplibreApi {
    maplibregl: Record<string, any> & {
      Map: new (options: Record<string, unknown>) => unknown
    }
  }
  interface MaplibreInput {
    version?: string
  }
  interface MapsFacadeProps {
    apiKey: string
    center: LatLng
    zoom: number
    markers?: LatLng[]
    ratio?: number
  }
  interface MatomoAnalyticsApi {
    _paq: {
      push(command: unknown[]): void
    }
  }
  interface MatomoAnalyticsInput {
    matomoUrl: string
    siteId: string | number
    trackerUrl?: string
  }
  interface MetaPixelApi {
    fbq: Fbq
  }
  interface MetaPixelInput {
    id: string | number
  }
  interface MixpanelApi {
    mixpanel: {
      track(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string): void
      reset(): void
      register(properties: Record<string, unknown>): void
      people: {
        set(properties: Record<string, unknown>): void
      }
      opt_in_tracking(): void
      opt_out_tracking(): void
    }
  }
  interface MixpanelInput {
    token: string
    apiHost?: string
  }
  type NpmApi = Record<string, unknown>
  interface NpmInput {
    packageName: string
    file?: string
    version?: string
    registry?: "jsdelivr" | "unpkg" | "cdnjs"
  }
  interface PaypalApi {
    paypal: {
      Buttons(options: Record<string, unknown>): {
        render(container: string | Element): Promise<void>
        isEligible(): boolean
      }
    } & Record<string, unknown>
  }
  interface PaypalInput {
    clientId: string
    currency?: string
    components?: string[]
  }
  interface PlausibleAnalyticsApi {
    plausible: (event: string, options?: PlausibleEventOptions) => void
  }
  interface PlausibleAnalyticsInput {
    domain: string
    extensions?: string[]
    apiHost?: string
  }
  interface PlausibleEventOptions {
    props?: Record<string, string | number | boolean>
    revenue?: {
      currency: string
      amount: number
    }
    u?: string
    callback?: () => void
  }
  type PostConsentTrigger = "onIdle" | Promise<unknown>
  interface PosthogApi {
    posthog: {
      capture(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string, properties?: Record<string, unknown>): void
      reset(): void
      register(properties: Record<string, unknown>): void
      isFeatureEnabled(flag: string): boolean | undefined
      getFeatureFlag(flag: string): boolean | string | undefined
      opt_in_capturing(): void
      opt_out_capturing(): void
    }
  }
  interface PosthogInput {
    apiKey: string
    region?: "us" | "eu"
    apiHost?: string
    config?: Record<string, unknown>
  }
  interface RedditPixelApi {
    rdt: (command: "init" | "track" | "disableFirstPartyCookies", ...args: unknown[]) => void
  }
  interface RedditPixelInput {
    id: string
  }
  interface RybbitApi {
    rybbit: {
      pageview(): void
      event(name: string, properties?: Record<string, unknown>): void
      identify(userId: string): void
      clearUserId(): void
    }
  }
  interface RybbitInput {
    siteId: string | number
    host?: string
  }
  export function Script<T = unknown>({ trigger, onLoad, onReady, onError, ...input }: ScriptProps<T>): null
  interface ScriptActions<T = unknown> {
    load(): Promise<T | undefined>
    remove(): boolean
    reload(): Promise<T | undefined>
    onLoaded(callback: (value: T | undefined) => void): () => void
    onError(callback: (error: Error) => void): () => void
    warmup(strategy: WarmupStrategy): void
    dispose(): void
  }
  interface ScriptConsent extends Promise<void> {
    accept(categories?: true | Record<string, boolean>): void
    revoke(): void
    for(category: string): Promise<void>
  }
  type ScriptElementTrigger = "visible" | "mouseover" | string[]
  interface ScriptInput {
    src: string
    async?: boolean
    defer?: boolean
    type?: string
    nomodule?: boolean
    integrity?: string
    crossorigin?: "anonymous" | "use-credentials" | false
    referrerpolicy?: ReferrerPolicy
    key?: string
    [data: `data-${string}`]: string
  }
  interface ScriptPage {
    title: string
    path: string
  }
  export interface ScriptProps<T = unknown> extends Omit<ScriptInput, "src"> {
    src: string
    trigger?: ScriptTrigger
    onLoad?: (value: T | undefined) => void
    onReady?: (value: T | undefined) => void
    onError?: (error: Error) => void
  }
  type ScriptRegistryOptions<T = unknown> = Omit<UseScriptOptions<T>, "use">
  type ScriptStatus = "awaitingLoad" | "loading" | "loaded" | "error" | "removed"
  type ScriptTrigger = "client" | "server" | "manual" | Promise<unknown>
  interface ScriptTriggerConsentOptions<Consent = never> {
    consent?: Promise<boolean> | Consent
    postConsentTrigger?: PostConsentTrigger
  }
  interface ScriptTriggerElementOptions<El> {
    trigger: ScriptElementTrigger
    el: El
  }
  interface ScriptTriggerIdleTimeoutOptions {
    timeout?: number
  }
  interface ScriptTriggerInteractionOptions<Target = EventTarget> {
    events?: string[]
    target?: Target
  }
  interface SegmentApi {
    analytics: {
      track(event: string, properties?: Record<string, unknown>): void
      page(name?: string, properties?: Record<string, unknown>): void
      identify(userId: string, traits?: Record<string, unknown>): void
      group(groupId: string, traits?: Record<string, unknown>): void
      alias(userId: string, previousId?: string): void
      reset(): void
    }
  }
  interface SegmentInput {
    writeKey: string
  }
  interface SnapchatPixelApi {
    snaptr: (command: "init" | "track", ...args: unknown[]) => void
  }
  interface SnapchatPixelInput {
    id: string
  }
  interface SpeedcurveApi {
    LUX: {
      send(): void
      init(): void
      addData(name: string, value: string | number | boolean): void
      mark(name: string): void
      measure(name: string, start?: string, end?: string): void
      label?: string
    }
  }
  interface SpeedcurveInput {
    id: string | number
  }
  interface StripeApi {
    Stripe: (publishableKey: string, options?: Record<string, unknown>) => unknown
  }
  type StripeInput = Record<string, never>
  interface TawkApi {
    Tawk_API: {
      maximize(): void
      minimize(): void
      toggle(): void
      popup(): void
      showWidget(): void
      hideWidget(): void
      toggleVisibility(): void
      setAttributes(attributes: Record<string, unknown>, callback?: (error?: unknown) => void): void
      addEvent(name: string, metadata?: Record<string, unknown>, callback?: (error?: unknown) => void): void
      onLoad?: () => void
    }
  }
  interface TawkInput {
    propertyId: string
    widgetId: string
  }
  interface TiktokPixelApi {
    ttq: {
      page(): void
      track(event: string, parameters?: Record<string, unknown>): void
      identify(parameters: Record<string, unknown>): void
      holdConsent(): void
      grantConsent(): void
      revokeConsent(): void
    }
  }
  interface TiktokPixelInput {
    id: string
  }
  interface UmamiAnalyticsApi {
    umami: {
      track(event?: string | Record<string, unknown>, data?: Record<string, unknown>): void
      identify(id: string | Record<string, unknown>, data?: Record<string, unknown>): void
    }
  }
  interface UmamiAnalyticsInput {
    websiteId: string
    hostUrl?: string
    domains?: string[]
  }
  type UseScript<T, S> = ScriptActions<T> & {
    readonly status: S
    readonly proxy: T
  }
  interface UseScriptOptions<T = unknown> {
    trigger?: ScriptTrigger
    use?: () => T | undefined
    warmupStrategy?: false | WarmupStrategy
  }
  type UseScripts<S> = {
    readonly [Name in keyof HamurScripts]?: UseScript<HamurScripts[Name], S>
  }
  interface UsercentricsApi {
    UC_UI: {
      isInitialized(): boolean
      showFirstLayer(): Promise<void>
      showSecondLayer(): Promise<void>
      acceptAllConsents(): Promise<void>
      denyAllConsents(): Promise<void>
      closeCMP(): void
    }
  }
  interface UsercentricsInput {
    id: string
  }
  interface VercelAnalyticsApi {
    va: (event: "event" | "pageview" | "beforeSend", properties?: unknown) => void
  }
  interface VercelAnalyticsInput {
    mode?: "auto" | "development" | "production"
    debug?: boolean
  }
  interface VimeoFacadeProps {
    videoId: string | number
    title?: string
    ratio?: number
  }
  export function VimeoPlayer(props: VimeoFacadeProps & FacadeProps): ComponentChildren
  interface VimeoPlayerApi {
    Vimeo: {
      Player: new (element: string | Element, options?: Record<string, unknown>) => unknown
    }
  }
  type VimeoPlayerInput = Record<string, never>
  type WarmupStrategy = "preload" | "preconnect" | "dns-prefetch"
  interface XEmbedApi {
    twttr: {
      widgets: {
        load(element?: Element): void
        createTweet(
          tweetId: string,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
        createTimeline(
          source: Record<string, unknown>,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
      }
      ready(callback: (twttr: unknown) => void): void
    }
  }
  type XEmbedInput = Record<string, never>
  interface XPixelApi {
    twq: (command: "config" | "event", ...args: unknown[]) => void
  }
  interface XPixelInput {
    id: string
  }
  interface YouTubeFacadeProps {
    videoId: string
    title?: string
    playerVars?: Record<string, string | number>
    ratio?: number
    host?: string
  }
  export function YouTubePlayer(props: YouTubeFacadeProps & FacadeProps): ComponentChildren
  interface YoutubePlayerApi {
    YT: {
      Player: new (element: string | Element, options: Record<string, unknown>) => unknown
      loaded?: number
      ready?(callback: () => void): void
    }
  }
  type YoutubePlayerInput = Record<string, never>
  export function useScript<T = unknown>(
    input: string | ScriptInput,
    options?: UseScriptOptions<T>,
  ): UseScript<T, ScriptStatus>
  export function useScriptAhrefsAnalytics(
    input: AhrefsAnalyticsInput,
    options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
  ): UseScript<AhrefsAnalyticsApi, ScriptStatus>
  export function useScriptBingUet(
    input: BingUetInput,
    options?: ScriptRegistryOptions<BingUetApi>,
  ): UseScript<BingUetApi, ScriptStatus>
  export function useScriptBlueskyEmbed(
    input?: BlueskyEmbedInput,
    options?: ScriptRegistryOptions<BlueskyEmbedApi>,
  ): UseScript<BlueskyEmbedApi, ScriptStatus>
  export function useScriptCalendly(
    input?: CalendlyInput,
    options?: ScriptRegistryOptions<CalendlyApi>,
  ): UseScript<CalendlyApi, ScriptStatus>
  export function useScriptClarity(
    input: ClarityInput,
    options?: ScriptRegistryOptions<ClarityApi>,
  ): UseScript<ClarityApi, ScriptStatus>
  export function useScriptCloudflareWebAnalytics(
    input: CloudflareWebAnalyticsInput,
    options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
  ): UseScript<CloudflareWebAnalyticsApi, ScriptStatus>
  export function useScriptCrisp(
    input: CrispInput,
    options?: ScriptRegistryOptions<CrispApi>,
  ): UseScript<CrispApi, ScriptStatus>
  export function useScriptDatabuddy(
    input: DatabuddyInput,
    options?: ScriptRegistryOptions<DatabuddyApi>,
  ): UseScript<DatabuddyApi, ScriptStatus>
  export function useScriptEventPage(callback: (page: ScriptPage) => void): void
  export function useScriptFathomAnalytics(
    input: FathomAnalyticsInput,
    options?: ScriptRegistryOptions<FathomAnalyticsApi>,
  ): UseScript<FathomAnalyticsApi, ScriptStatus>
  export function useScriptGoogleAdsense(
    input: GoogleAdsenseInput,
    options?: ScriptRegistryOptions<GoogleAdsenseApi>,
  ): UseScript<GoogleAdsenseApi, ScriptStatus>
  export function useScriptGoogleAnalytics(
    input: GoogleAnalyticsInput,
    options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
  ): UseScript<GoogleAnalyticsApi, ScriptStatus>
  export function useScriptGoogleMaps(
    input: GoogleMapsInput,
    options?: ScriptRegistryOptions<GoogleMapsApi>,
  ): UseScript<GoogleMapsApi, ScriptStatus>
  export function useScriptGoogleRecaptcha(
    input: GoogleRecaptchaInput,
    options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
  ): UseScript<GoogleRecaptchaApi, ScriptStatus>
  export function useScriptGoogleSignIn(
    input: GoogleSignInInput,
    options?: ScriptRegistryOptions<GoogleSignInApi>,
  ): UseScript<GoogleSignInApi, ScriptStatus>
  export function useScriptGoogleTagManager(
    input: GoogleTagManagerInput,
    options?: ScriptRegistryOptions<GoogleTagManagerApi>,
  ): UseScript<GoogleTagManagerApi, ScriptStatus>
  export function useScriptHotjar(
    input: HotjarInput,
    options?: ScriptRegistryOptions<HotjarApi>,
  ): UseScript<HotjarApi, ScriptStatus>
  export function useScriptInstagramEmbed(
    input?: InstagramEmbedInput,
    options?: ScriptRegistryOptions<InstagramEmbedApi>,
  ): UseScript<InstagramEmbedApi, ScriptStatus>
  export function useScriptIntercom(
    input: IntercomInput,
    options?: ScriptRegistryOptions<IntercomApi>,
  ): UseScript<IntercomApi, ScriptStatus>
  export function useScriptLeaflet(
    input?: LeafletInput,
    options?: ScriptRegistryOptions<LeafletApi>,
  ): UseScript<LeafletApi, ScriptStatus>
  export function useScriptLemonSqueezy(
    input?: LemonSqueezyInput,
    options?: ScriptRegistryOptions<LemonSqueezyApi>,
  ): UseScript<LemonSqueezyApi, ScriptStatus>
  export function useScriptLinkedinInsight(
    input: LinkedinInsightInput,
    options?: ScriptRegistryOptions<LinkedinInsightApi>,
  ): UseScript<LinkedinInsightApi, ScriptStatus>
  export function useScriptMaplibre(
    input?: MaplibreInput,
    options?: ScriptRegistryOptions<MaplibreApi>,
  ): UseScript<MaplibreApi, ScriptStatus>
  export function useScriptMatomoAnalytics(
    input: MatomoAnalyticsInput,
    options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
  ): UseScript<MatomoAnalyticsApi, ScriptStatus>
  export function useScriptMetaPixel(
    input: MetaPixelInput,
    options?: ScriptRegistryOptions<MetaPixelApi>,
  ): UseScript<MetaPixelApi, ScriptStatus>
  export function useScriptMixpanel(
    input: MixpanelInput,
    options?: ScriptRegistryOptions<MixpanelApi>,
  ): UseScript<MixpanelApi, ScriptStatus>
  export function useScriptNpm(
    input: NpmInput,
    options?: ScriptRegistryOptions<NpmApi>,
  ): UseScript<NpmApi, ScriptStatus>
  export function useScriptPaypal(
    input: PaypalInput,
    options?: ScriptRegistryOptions<PaypalApi>,
  ): UseScript<PaypalApi, ScriptStatus>
  export function useScriptPlausibleAnalytics(
    input: PlausibleAnalyticsInput,
    options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
  ): UseScript<PlausibleAnalyticsApi, ScriptStatus>
  export function useScriptPosthog(
    input: PosthogInput,
    options?: ScriptRegistryOptions<PosthogApi>,
  ): UseScript<PosthogApi, ScriptStatus>
  export function useScriptRedditPixel(
    input: RedditPixelInput,
    options?: ScriptRegistryOptions<RedditPixelApi>,
  ): UseScript<RedditPixelApi, ScriptStatus>
  export function useScriptRybbit(
    input: RybbitInput,
    options?: ScriptRegistryOptions<RybbitApi>,
  ): UseScript<RybbitApi, ScriptStatus>
  export function useScriptSegment(
    input: SegmentInput,
    options?: ScriptRegistryOptions<SegmentApi>,
  ): UseScript<SegmentApi, ScriptStatus>
  export function useScriptSnapchatPixel(
    input: SnapchatPixelInput,
    options?: ScriptRegistryOptions<SnapchatPixelApi>,
  ): UseScript<SnapchatPixelApi, ScriptStatus>
  export function useScriptSpeedcurve(
    input: SpeedcurveInput,
    options?: ScriptRegistryOptions<SpeedcurveApi>,
  ): UseScript<SpeedcurveApi, ScriptStatus>
  export function useScriptStripe(
    input?: StripeInput,
    options?: ScriptRegistryOptions<StripeApi>,
  ): UseScript<StripeApi, ScriptStatus>
  export function useScriptTawk(
    input: TawkInput,
    options?: ScriptRegistryOptions<TawkApi>,
  ): UseScript<TawkApi, ScriptStatus>
  export function useScriptTiktokPixel(
    input: TiktokPixelInput,
    options?: ScriptRegistryOptions<TiktokPixelApi>,
  ): UseScript<TiktokPixelApi, ScriptStatus>
  export function useScriptTriggerConsent({
    consent,
    postConsentTrigger,
  }?: ScriptTriggerConsentOptions<boolean>): ScriptConsent
  export function useScriptTriggerElement({
    trigger,
    el,
  }: ScriptTriggerElementOptions<RefObject<Element | null>>): Promise<void>
  export function useScriptTriggerIdleTimeout(options?: ScriptTriggerIdleTimeoutOptions): Promise<void>
  export function useScriptTriggerInteraction(options?: ScriptTriggerInteractionOptions): Promise<void>
  export function useScriptUmamiAnalytics(
    input: UmamiAnalyticsInput,
    options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
  ): UseScript<UmamiAnalyticsApi, ScriptStatus>
  export function useScriptUsercentrics(
    input: UsercentricsInput,
    options?: ScriptRegistryOptions<UsercentricsApi>,
  ): UseScript<UsercentricsApi, ScriptStatus>
  export function useScriptVercelAnalytics(
    input?: VercelAnalyticsInput,
    options?: ScriptRegistryOptions<VercelAnalyticsApi>,
  ): UseScript<VercelAnalyticsApi, ScriptStatus>
  export function useScriptVimeoPlayer(
    input?: VimeoPlayerInput,
    options?: ScriptRegistryOptions<VimeoPlayerApi>,
  ): UseScript<VimeoPlayerApi, ScriptStatus>
  export function useScriptXEmbed(
    input?: XEmbedInput,
    options?: ScriptRegistryOptions<XEmbedApi>,
  ): UseScript<XEmbedApi, ScriptStatus>
  export function useScriptXPixel(
    input: XPixelInput,
    options?: ScriptRegistryOptions<XPixelApi>,
  ): UseScript<XPixelApi, ScriptStatus>
  export function useScriptYoutubePlayer(
    input?: YoutubePlayerInput,
    options?: ScriptRegistryOptions<YoutubePlayerApi>,
  ): UseScript<YoutubePlayerApi, ScriptStatus>
  export function useScripts(): UseScripts<ScriptStatus>
}

// @hamur/scripts/svelte
declare module "@hamur/scripts/svelte" {
  type AhrefsAnalyticsApi = Record<string, never>
  interface AhrefsAnalyticsInput {
    key: string
  }
  interface BingUetApi {
    uetq: {
      push(command: string, ...args: unknown[]): void
    }
  }
  interface BingUetInput {
    id: string | number
  }
  type BlueskyEmbedApi = Record<string, never>
  type BlueskyEmbedInput = Record<string, never>
  interface CalendlyApi {
    Calendly: {
      initInlineWidget(options: {
        url: string
        parentElement: Element
        prefill?: Record<string, unknown>
        utm?: Record<string, string>
      }): void
      initPopupWidget(options: { url: string; prefill?: Record<string, unknown>; utm?: Record<string, string> }): void
      initBadgeWidget(options: {
        url: string
        text: string
        color: string
        textColor: string
        branding?: boolean
      }): void
      showPopupWidget(url: string): void
      closePopupWidget(): void
    }
  }
  type CalendlyInput = Record<string, never>
  interface ClarityApi {
    clarity: (command: "set" | "event" | "identify" | "consent" | "upgrade", ...args: unknown[]) => void
  }
  interface ClarityInput {
    id: string
  }
  interface CloudflareWebAnalyticsApi {
    __cfBeacon: {
      token: string
      spa?: boolean
    }
  }
  interface CloudflareWebAnalyticsInput {
    token: string
    spa?: boolean
  }
  interface CrispApi {
    $crisp: {
      push(command: unknown[]): void
    }
  }
  export { default as CrispFacade } from "./src/adapters/CrispFacade.svelte"
  interface CrispInput {
    id: string
  }
  interface DatabuddyApi {
    databuddy: {
      track(event: string, properties?: Record<string, unknown>): void
      screenView(properties?: Record<string, unknown>): void
    }
  }
  interface DatabuddyInput {
    clientId: string
  }
  export interface FacadeProps {
    trigger?: FacadeTriggerName | Promise<void>
    children?: Snippet
    loading?: Snippet
    error?: Snippet
  }
  type FacadeTriggerName = "click" | "visible" | "mouseover"
  interface FathomAnalyticsApi {
    fathom: {
      trackPageview(options?: { url?: string; referrer?: string }): void
      trackEvent(
        name: string,
        options?: {
          _value?: number
        },
      ): void
      blockTrackingForMe(): void
      enableTrackingForMe(): void
    }
  }
  interface FathomAnalyticsInput {
    site: string
    spa?: "auto" | "history" | "hash"
    honorDNT?: boolean
  }
  interface Fbq {
    (command: "init", pixelId: string, userData?: Record<string, unknown>): void
    (command: "track", event: string, parameters?: Record<string, unknown>): void
    (command: "trackCustom", event: string, parameters?: Record<string, unknown>): void
    (command: "consent", action: "grant" | "revoke"): void
  }
  interface GoogleAdsenseApi {
    adsbygoogle: {
      push(parameters: Record<string, unknown>): number
    }
  }
  interface GoogleAdsenseInput {
    client: string
  }
  export { default as GoogleAnalytics } from "./src/adapters/GoogleAnalytics.svelte"
  interface GoogleAnalyticsApi {
    gtag: Gtag
    dataLayer: unknown[]
  }
  interface GoogleAnalyticsInput {
    id: string
    l?: string
  }
  export { default as GoogleMaps } from "./src/adapters/GoogleMaps.svelte"
  interface GoogleMapsApi {
    maps: {
      importLibrary(name: string): Promise<unknown>
    } & Record<string, unknown>
  }
  interface GoogleMapsInput {
    apiKey: string
    libraries?: string[]
    language?: string
    region?: string
  }
  interface GoogleRecaptchaApi {
    grecaptcha: {
      ready(callback: () => void): void
      execute(
        siteKey: string,
        options: {
          action: string
        },
      ): Promise<string>
      render(container: string | Element, parameters: Record<string, unknown>): number
      getResponse(widgetId?: number): string
      reset(widgetId?: number): void
    }
  }
  interface GoogleRecaptchaInput {
    siteKey: string
    version?: "v2" | "v3"
    hl?: string
  }
  interface GoogleSignInApi {
    google: {
      accounts: {
        id: {
          initialize(
            config: {
              callback?: (response: { credential: string; select_by: string }) => void
              client_id?: string
            } & Record<string, unknown>,
          ): void
          renderButton(parent: Element, options: Record<string, unknown>): void
          prompt(listener?: (notification: unknown) => void): void
          cancel(): void
          disableAutoSelect(): void
          revoke(hint: string, done?: (response: unknown) => void): void
        }
      }
    }
  }
  interface GoogleSignInInput {
    clientId: string
  }
  export { default as GoogleTagManager } from "./src/adapters/GoogleTagManager.svelte"
  interface GoogleTagManagerApi {
    dataLayer: unknown[]
  }
  interface GoogleTagManagerInput {
    id: string
    l?: string
    auth?: string
    preview?: string
  }
  interface Gtag {
    (command: "js", date: Date): void
    (command: "config", targetId: string, params?: Record<string, unknown>): void
    (command: "event", name: string, params?: Record<string, unknown>): void
    (command: "set", params: Record<string, unknown>): void
    (command: "consent", mode: "default" | "update", params: Record<string, "granted" | "denied">): void
    (command: "get", targetId: string, field: string, callback: (value: unknown) => void): void
  }
  interface HamurScripts {}
  interface HotjarApi {
    hj: (command: "event" | "identify" | "stateChange", ...args: unknown[]) => void
  }
  interface HotjarInput {
    id: string | number
    sv?: number
  }
  interface InstagramEmbedApi {
    instgrm: {
      Embeds: {
        process(): void
      }
    }
  }
  type InstagramEmbedInput = Record<string, never>
  interface IntercomApi {
    Intercom: (
      command: "boot" | "update" | "show" | "hide" | "shutdown" | "showNewMessage" | "trackEvent" | "onShow" | "onHide",
      ...args: unknown[]
    ) => unknown
  }
  export { default as IntercomFacade } from "./src/adapters/IntercomFacade.svelte"
  interface IntercomInput {
    appId: string
    apiBase?: string
  }
  interface LeafletApi {
    L: Record<string, any> & {
      map(element: string | Element, options?: Record<string, unknown>): unknown
    }
  }
  interface LeafletInput {
    version?: string
  }
  interface LemonSqueezyApi {
    createLemonSqueezy(): void
    LemonSqueezy: {
      Setup(options: { eventHandler?: (event: { event: string; data?: unknown }) => void }): void
      Refresh(): void
      Url: {
        Open(url: string): void
        Close(): void
      }
    }
  }
  type LemonSqueezyInput = Record<string, never>
  interface LinkedinInsightApi {
    lintrk: (
      command: "track",
      parameters: {
        conversion_id: number
      },
    ) => void
  }
  interface LinkedinInsightInput {
    id: string | number
  }
  interface MaplibreApi {
    maplibregl: Record<string, any> & {
      Map: new (options: Record<string, unknown>) => unknown
    }
  }
  interface MaplibreInput {
    version?: string
  }
  interface MatomoAnalyticsApi {
    _paq: {
      push(command: unknown[]): void
    }
  }
  interface MatomoAnalyticsInput {
    matomoUrl: string
    siteId: string | number
    trackerUrl?: string
  }
  interface MetaPixelApi {
    fbq: Fbq
  }
  interface MetaPixelInput {
    id: string | number
  }
  interface MixpanelApi {
    mixpanel: {
      track(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string): void
      reset(): void
      register(properties: Record<string, unknown>): void
      people: {
        set(properties: Record<string, unknown>): void
      }
      opt_in_tracking(): void
      opt_out_tracking(): void
    }
  }
  interface MixpanelInput {
    token: string
    apiHost?: string
  }
  type NpmApi = Record<string, unknown>
  interface NpmInput {
    packageName: string
    file?: string
    version?: string
    registry?: "jsdelivr" | "unpkg" | "cdnjs"
  }
  interface PaypalApi {
    paypal: {
      Buttons(options: Record<string, unknown>): {
        render(container: string | Element): Promise<void>
        isEligible(): boolean
      }
    } & Record<string, unknown>
  }
  interface PaypalInput {
    clientId: string
    currency?: string
    components?: string[]
  }
  interface PlausibleAnalyticsApi {
    plausible: (event: string, options?: PlausibleEventOptions) => void
  }
  interface PlausibleAnalyticsInput {
    domain: string
    extensions?: string[]
    apiHost?: string
  }
  interface PlausibleEventOptions {
    props?: Record<string, string | number | boolean>
    revenue?: {
      currency: string
      amount: number
    }
    u?: string
    callback?: () => void
  }
  type PostConsentTrigger = "onIdle" | Promise<unknown>
  interface PosthogApi {
    posthog: {
      capture(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string, properties?: Record<string, unknown>): void
      reset(): void
      register(properties: Record<string, unknown>): void
      isFeatureEnabled(flag: string): boolean | undefined
      getFeatureFlag(flag: string): boolean | string | undefined
      opt_in_capturing(): void
      opt_out_capturing(): void
    }
  }
  interface PosthogInput {
    apiKey: string
    region?: "us" | "eu"
    apiHost?: string
    config?: Record<string, unknown>
  }
  interface RedditPixelApi {
    rdt: (command: "init" | "track" | "disableFirstPartyCookies", ...args: unknown[]) => void
  }
  interface RedditPixelInput {
    id: string
  }
  interface RybbitApi {
    rybbit: {
      pageview(): void
      event(name: string, properties?: Record<string, unknown>): void
      identify(userId: string): void
      clearUserId(): void
    }
  }
  interface RybbitInput {
    siteId: string | number
    host?: string
  }
  export { default as Script } from "./src/adapters/Script.svelte"
  interface ScriptActions<T = unknown> {
    load(): Promise<T | undefined>
    remove(): boolean
    reload(): Promise<T | undefined>
    onLoaded(callback: (value: T | undefined) => void): () => void
    onError(callback: (error: Error) => void): () => void
    warmup(strategy: WarmupStrategy): void
    dispose(): void
  }
  interface ScriptConsent extends Promise<void> {
    accept(categories?: true | Record<string, boolean>): void
    revoke(): void
    for(category: string): Promise<void>
  }
  type ScriptElementTrigger = "visible" | "mouseover" | string[]
  interface ScriptInput {
    src: string
    async?: boolean
    defer?: boolean
    type?: string
    nomodule?: boolean
    integrity?: string
    crossorigin?: "anonymous" | "use-credentials" | false
    referrerpolicy?: ReferrerPolicy
    key?: string
    [data: `data-${string}`]: string
  }
  interface ScriptPage {
    title: string
    path: string
  }
  export interface ScriptProps<T = unknown> extends Omit<ScriptInput, "src"> {
    src: string
    trigger?: ScriptTrigger
    onLoad?: (value: T | undefined) => void
    onReady?: (value: T | undefined) => void
    onError?: (error: Error) => void
  }
  type ScriptRegistryOptions<T = unknown> = Omit<UseScriptOptions<T>, "use">
  type ScriptStatus = "awaitingLoad" | "loading" | "loaded" | "error" | "removed"
  type ScriptTrigger = "client" | "server" | "manual" | Promise<unknown>
  interface ScriptTriggerConsentOptions<Consent = never> {
    consent?: Promise<boolean> | Consent
    postConsentTrigger?: PostConsentTrigger
  }
  interface ScriptTriggerElementOptions<El> {
    trigger: ScriptElementTrigger
    el: El
  }
  interface ScriptTriggerIdleTimeoutOptions {
    timeout?: number
  }
  interface ScriptTriggerInteractionOptions<Target = EventTarget> {
    events?: string[]
    target?: Target
  }
  interface SegmentApi {
    analytics: {
      track(event: string, properties?: Record<string, unknown>): void
      page(name?: string, properties?: Record<string, unknown>): void
      identify(userId: string, traits?: Record<string, unknown>): void
      group(groupId: string, traits?: Record<string, unknown>): void
      alias(userId: string, previousId?: string): void
      reset(): void
    }
  }
  interface SegmentInput {
    writeKey: string
  }
  interface SnapchatPixelApi {
    snaptr: (command: "init" | "track", ...args: unknown[]) => void
  }
  interface SnapchatPixelInput {
    id: string
  }
  interface SpeedcurveApi {
    LUX: {
      send(): void
      init(): void
      addData(name: string, value: string | number | boolean): void
      mark(name: string): void
      measure(name: string, start?: string, end?: string): void
      label?: string
    }
  }
  interface SpeedcurveInput {
    id: string | number
  }
  interface StripeApi {
    Stripe: (publishableKey: string, options?: Record<string, unknown>) => unknown
  }
  type StripeInput = Record<string, never>
  interface TawkApi {
    Tawk_API: {
      maximize(): void
      minimize(): void
      toggle(): void
      popup(): void
      showWidget(): void
      hideWidget(): void
      toggleVisibility(): void
      setAttributes(attributes: Record<string, unknown>, callback?: (error?: unknown) => void): void
      addEvent(name: string, metadata?: Record<string, unknown>, callback?: (error?: unknown) => void): void
      onLoad?: () => void
    }
  }
  interface TawkInput {
    propertyId: string
    widgetId: string
  }
  interface TiktokPixelApi {
    ttq: {
      page(): void
      track(event: string, parameters?: Record<string, unknown>): void
      identify(parameters: Record<string, unknown>): void
      holdConsent(): void
      grantConsent(): void
      revokeConsent(): void
    }
  }
  interface TiktokPixelInput {
    id: string
  }
  interface UmamiAnalyticsApi {
    umami: {
      track(event?: string | Record<string, unknown>, data?: Record<string, unknown>): void
      identify(id: string | Record<string, unknown>, data?: Record<string, unknown>): void
    }
  }
  interface UmamiAnalyticsInput {
    websiteId: string
    hostUrl?: string
    domains?: string[]
  }
  type UseScript<T, S> = ScriptActions<T> & {
    readonly status: S
    readonly proxy: T
  }
  interface UseScriptOptions<T = unknown> {
    trigger?: ScriptTrigger
    use?: () => T | undefined
    warmupStrategy?: false | WarmupStrategy
  }
  type UseScripts<S> = {
    readonly [Name in keyof HamurScripts]?: UseScript<HamurScripts[Name], S>
  }
  interface UsercentricsApi {
    UC_UI: {
      isInitialized(): boolean
      showFirstLayer(): Promise<void>
      showSecondLayer(): Promise<void>
      acceptAllConsents(): Promise<void>
      denyAllConsents(): Promise<void>
      closeCMP(): void
    }
  }
  interface UsercentricsInput {
    id: string
  }
  interface VercelAnalyticsApi {
    va: (event: "event" | "pageview" | "beforeSend", properties?: unknown) => void
  }
  interface VercelAnalyticsInput {
    mode?: "auto" | "development" | "production"
    debug?: boolean
  }
  export { default as VimeoPlayer } from "./src/adapters/VimeoPlayer.svelte"
  interface VimeoPlayerApi {
    Vimeo: {
      Player: new (element: string | Element, options?: Record<string, unknown>) => unknown
    }
  }
  type VimeoPlayerInput = Record<string, never>
  type WarmupStrategy = "preload" | "preconnect" | "dns-prefetch"
  interface XEmbedApi {
    twttr: {
      widgets: {
        load(element?: Element): void
        createTweet(
          tweetId: string,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
        createTimeline(
          source: Record<string, unknown>,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
      }
      ready(callback: (twttr: unknown) => void): void
    }
  }
  type XEmbedInput = Record<string, never>
  interface XPixelApi {
    twq: (command: "config" | "event", ...args: unknown[]) => void
  }
  interface XPixelInput {
    id: string
  }
  export { default as YouTubePlayer } from "./src/adapters/YouTubePlayer.svelte"
  interface YoutubePlayerApi {
    YT: {
      Player: new (element: string | Element, options: Record<string, unknown>) => unknown
      loaded?: number
      ready?(callback: () => void): void
    }
  }
  type YoutubePlayerInput = Record<string, never>
  export function useScript<T = unknown>(
    input: string | ScriptInput,
    options?: UseScriptOptions<T>,
  ): UseScript<
    T,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptAhrefsAnalytics(
    input: AhrefsAnalyticsInput,
    options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
  ): UseScript<
    AhrefsAnalyticsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptBingUet(
    input: BingUetInput,
    options?: ScriptRegistryOptions<BingUetApi>,
  ): UseScript<
    BingUetApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptBlueskyEmbed(
    input?: BlueskyEmbedInput,
    options?: ScriptRegistryOptions<BlueskyEmbedApi>,
  ): UseScript<
    BlueskyEmbedApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptCalendly(
    input?: CalendlyInput,
    options?: ScriptRegistryOptions<CalendlyApi>,
  ): UseScript<
    CalendlyApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptClarity(
    input: ClarityInput,
    options?: ScriptRegistryOptions<ClarityApi>,
  ): UseScript<
    ClarityApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptCloudflareWebAnalytics(
    input: CloudflareWebAnalyticsInput,
    options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
  ): UseScript<
    CloudflareWebAnalyticsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptCrisp(
    input: CrispInput,
    options?: ScriptRegistryOptions<CrispApi>,
  ): UseScript<
    CrispApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptDatabuddy(
    input: DatabuddyInput,
    options?: ScriptRegistryOptions<DatabuddyApi>,
  ): UseScript<
    DatabuddyApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptEventPage(callback: (page: ScriptPage) => void): void
  export function useScriptFathomAnalytics(
    input: FathomAnalyticsInput,
    options?: ScriptRegistryOptions<FathomAnalyticsApi>,
  ): UseScript<
    FathomAnalyticsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptGoogleAdsense(
    input: GoogleAdsenseInput,
    options?: ScriptRegistryOptions<GoogleAdsenseApi>,
  ): UseScript<
    GoogleAdsenseApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptGoogleAnalytics(
    input: GoogleAnalyticsInput,
    options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
  ): UseScript<
    GoogleAnalyticsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptGoogleMaps(
    input: GoogleMapsInput,
    options?: ScriptRegistryOptions<GoogleMapsApi>,
  ): UseScript<
    GoogleMapsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptGoogleRecaptcha(
    input: GoogleRecaptchaInput,
    options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
  ): UseScript<
    GoogleRecaptchaApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptGoogleSignIn(
    input: GoogleSignInInput,
    options?: ScriptRegistryOptions<GoogleSignInApi>,
  ): UseScript<
    GoogleSignInApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptGoogleTagManager(
    input: GoogleTagManagerInput,
    options?: ScriptRegistryOptions<GoogleTagManagerApi>,
  ): UseScript<
    GoogleTagManagerApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptHotjar(
    input: HotjarInput,
    options?: ScriptRegistryOptions<HotjarApi>,
  ): UseScript<
    HotjarApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptInstagramEmbed(
    input?: InstagramEmbedInput,
    options?: ScriptRegistryOptions<InstagramEmbedApi>,
  ): UseScript<
    InstagramEmbedApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptIntercom(
    input: IntercomInput,
    options?: ScriptRegistryOptions<IntercomApi>,
  ): UseScript<
    IntercomApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptLeaflet(
    input?: LeafletInput,
    options?: ScriptRegistryOptions<LeafletApi>,
  ): UseScript<
    LeafletApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptLemonSqueezy(
    input?: LemonSqueezyInput,
    options?: ScriptRegistryOptions<LemonSqueezyApi>,
  ): UseScript<
    LemonSqueezyApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptLinkedinInsight(
    input: LinkedinInsightInput,
    options?: ScriptRegistryOptions<LinkedinInsightApi>,
  ): UseScript<
    LinkedinInsightApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptMaplibre(
    input?: MaplibreInput,
    options?: ScriptRegistryOptions<MaplibreApi>,
  ): UseScript<
    MaplibreApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptMatomoAnalytics(
    input: MatomoAnalyticsInput,
    options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
  ): UseScript<
    MatomoAnalyticsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptMetaPixel(
    input: MetaPixelInput,
    options?: ScriptRegistryOptions<MetaPixelApi>,
  ): UseScript<
    MetaPixelApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptMixpanel(
    input: MixpanelInput,
    options?: ScriptRegistryOptions<MixpanelApi>,
  ): UseScript<
    MixpanelApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptNpm(
    input: NpmInput,
    options?: ScriptRegistryOptions<NpmApi>,
  ): UseScript<
    NpmApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptPaypal(
    input: PaypalInput,
    options?: ScriptRegistryOptions<PaypalApi>,
  ): UseScript<
    PaypalApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptPlausibleAnalytics(
    input: PlausibleAnalyticsInput,
    options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
  ): UseScript<
    PlausibleAnalyticsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptPosthog(
    input: PosthogInput,
    options?: ScriptRegistryOptions<PosthogApi>,
  ): UseScript<
    PosthogApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptRedditPixel(
    input: RedditPixelInput,
    options?: ScriptRegistryOptions<RedditPixelApi>,
  ): UseScript<
    RedditPixelApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptRybbit(
    input: RybbitInput,
    options?: ScriptRegistryOptions<RybbitApi>,
  ): UseScript<
    RybbitApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptSegment(
    input: SegmentInput,
    options?: ScriptRegistryOptions<SegmentApi>,
  ): UseScript<
    SegmentApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptSnapchatPixel(
    input: SnapchatPixelInput,
    options?: ScriptRegistryOptions<SnapchatPixelApi>,
  ): UseScript<
    SnapchatPixelApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptSpeedcurve(
    input: SpeedcurveInput,
    options?: ScriptRegistryOptions<SpeedcurveApi>,
  ): UseScript<
    SpeedcurveApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptStripe(
    input?: StripeInput,
    options?: ScriptRegistryOptions<StripeApi>,
  ): UseScript<
    StripeApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptTawk(
    input: TawkInput,
    options?: ScriptRegistryOptions<TawkApi>,
  ): UseScript<
    TawkApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptTiktokPixel(
    input: TiktokPixelInput,
    options?: ScriptRegistryOptions<TiktokPixelApi>,
  ): UseScript<
    TiktokPixelApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptTriggerConsent({
    consent,
    postConsentTrigger,
  }?: ScriptTriggerConsentOptions<() => boolean>): ScriptConsent
  export function useScriptTriggerElement({
    trigger,
    el,
  }: ScriptTriggerElementOptions<() => Element | undefined>): Promise<void>
  export function useScriptTriggerIdleTimeout(options?: ScriptTriggerIdleTimeoutOptions): Promise<void>
  export function useScriptTriggerInteraction({ events, target }?: ScriptTriggerInteractionOptions): Promise<void>
  export function useScriptUmamiAnalytics(
    input: UmamiAnalyticsInput,
    options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
  ): UseScript<
    UmamiAnalyticsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptUsercentrics(
    input: UsercentricsInput,
    options?: ScriptRegistryOptions<UsercentricsApi>,
  ): UseScript<
    UsercentricsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptVercelAnalytics(
    input?: VercelAnalyticsInput,
    options?: ScriptRegistryOptions<VercelAnalyticsApi>,
  ): UseScript<
    VercelAnalyticsApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptVimeoPlayer(
    input?: VimeoPlayerInput,
    options?: ScriptRegistryOptions<VimeoPlayerApi>,
  ): UseScript<
    VimeoPlayerApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptXEmbed(
    input?: XEmbedInput,
    options?: ScriptRegistryOptions<XEmbedApi>,
  ): UseScript<
    XEmbedApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptXPixel(
    input: XPixelInput,
    options?: ScriptRegistryOptions<XPixelApi>,
  ): UseScript<
    XPixelApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScriptYoutubePlayer(
    input?: YoutubePlayerInput,
    options?: ScriptRegistryOptions<YoutubePlayerApi>,
  ): UseScript<
    YoutubePlayerApi,
    {
      readonly current: ScriptStatus
    }
  >
  export function useScripts(): UseScripts<{
    readonly current: ScriptStatus
  }>
}

// @hamur/scripts/solid
declare module "@hamur/scripts/solid" {
  type AhrefsAnalyticsApi = Record<string, never>
  interface AhrefsAnalyticsInput {
    key: string
  }
  interface BingUetApi {
    uetq: {
      push(command: string, ...args: unknown[]): void
    }
  }
  interface BingUetInput {
    id: string | number
  }
  type BlueskyEmbedApi = Record<string, never>
  type BlueskyEmbedInput = Record<string, never>
  interface CalendlyApi {
    Calendly: {
      initInlineWidget(options: {
        url: string
        parentElement: Element
        prefill?: Record<string, unknown>
        utm?: Record<string, string>
      }): void
      initPopupWidget(options: { url: string; prefill?: Record<string, unknown>; utm?: Record<string, string> }): void
      initBadgeWidget(options: {
        url: string
        text: string
        color: string
        textColor: string
        branding?: boolean
      }): void
      showPopupWidget(url: string): void
      closePopupWidget(): void
    }
  }
  type CalendlyInput = Record<string, never>
  interface ClarityApi {
    clarity: (command: "set" | "event" | "identify" | "consent" | "upgrade", ...args: unknown[]) => void
  }
  interface ClarityInput {
    id: string
  }
  interface CloudflareWebAnalyticsApi {
    __cfBeacon: {
      token: string
      spa?: boolean
    }
  }
  interface CloudflareWebAnalyticsInput {
    token: string
    spa?: boolean
  }
  interface CrispApi {
    $crisp: {
      push(command: unknown[]): void
    }
  }
  export function CrispFacade(props: CrispFacadeProps & FacadeProps): JSX.Element
  interface CrispFacadeProps {
    websiteId: string
  }
  interface CrispInput {
    id: string
  }
  interface DatabuddyApi {
    databuddy: {
      track(event: string, properties?: Record<string, unknown>): void
      screenView(properties?: Record<string, unknown>): void
    }
  }
  interface DatabuddyInput {
    clientId: string
  }
  export interface FacadeProps {
    trigger?: FacadeTriggerName | Promise<void>
    children?: JSX.Element
    loading?: JSX.Element
    error?: JSX.Element
  }
  type FacadeTriggerName = "click" | "visible" | "mouseover"
  interface FathomAnalyticsApi {
    fathom: {
      trackPageview(options?: { url?: string; referrer?: string }): void
      trackEvent(
        name: string,
        options?: {
          _value?: number
        },
      ): void
      blockTrackingForMe(): void
      enableTrackingForMe(): void
    }
  }
  interface FathomAnalyticsInput {
    site: string
    spa?: "auto" | "history" | "hash"
    honorDNT?: boolean
  }
  interface Fbq {
    (command: "init", pixelId: string, userData?: Record<string, unknown>): void
    (command: "track", event: string, parameters?: Record<string, unknown>): void
    (command: "trackCustom", event: string, parameters?: Record<string, unknown>): void
    (command: "consent", action: "grant" | "revoke"): void
  }
  interface GoogleAdsenseApi {
    adsbygoogle: {
      push(parameters: Record<string, unknown>): number
    }
  }
  interface GoogleAdsenseInput {
    client: string
  }
  export function GoogleAnalytics(props: GoogleAnalyticsProps): JSX.Element
  interface GoogleAnalyticsApi {
    gtag: Gtag
    dataLayer: unknown[]
  }
  interface GoogleAnalyticsInput {
    id: string
    l?: string
  }
  export interface GoogleAnalyticsProps {
    id: string
    trigger?: ScriptTrigger
  }
  export function GoogleMaps(props: MapsFacadeProps & FacadeProps): JSX.Element
  interface GoogleMapsApi {
    maps: {
      importLibrary(name: string): Promise<unknown>
    } & Record<string, unknown>
  }
  interface GoogleMapsInput {
    apiKey: string
    libraries?: string[]
    language?: string
    region?: string
  }
  interface GoogleRecaptchaApi {
    grecaptcha: {
      ready(callback: () => void): void
      execute(
        siteKey: string,
        options: {
          action: string
        },
      ): Promise<string>
      render(container: string | Element, parameters: Record<string, unknown>): number
      getResponse(widgetId?: number): string
      reset(widgetId?: number): void
    }
  }
  interface GoogleRecaptchaInput {
    siteKey: string
    version?: "v2" | "v3"
    hl?: string
  }
  interface GoogleSignInApi {
    google: {
      accounts: {
        id: {
          initialize(
            config: {
              callback?: (response: { credential: string; select_by: string }) => void
              client_id?: string
            } & Record<string, unknown>,
          ): void
          renderButton(parent: Element, options: Record<string, unknown>): void
          prompt(listener?: (notification: unknown) => void): void
          cancel(): void
          disableAutoSelect(): void
          revoke(hint: string, done?: (response: unknown) => void): void
        }
      }
    }
  }
  interface GoogleSignInInput {
    clientId: string
  }
  export function GoogleTagManager(props: GoogleTagManagerProps): JSX.Element
  interface GoogleTagManagerApi {
    dataLayer: unknown[]
  }
  interface GoogleTagManagerInput {
    id: string
    l?: string
    auth?: string
    preview?: string
  }
  export interface GoogleTagManagerProps {
    id: string
    trigger?: ScriptTrigger
  }
  interface Gtag {
    (command: "js", date: Date): void
    (command: "config", targetId: string, params?: Record<string, unknown>): void
    (command: "event", name: string, params?: Record<string, unknown>): void
    (command: "set", params: Record<string, unknown>): void
    (command: "consent", mode: "default" | "update", params: Record<string, "granted" | "denied">): void
    (command: "get", targetId: string, field: string, callback: (value: unknown) => void): void
  }
  interface HamurScripts {}
  interface HotjarApi {
    hj: (command: "event" | "identify" | "stateChange", ...args: unknown[]) => void
  }
  interface HotjarInput {
    id: string | number
    sv?: number
  }
  interface InstagramEmbedApi {
    instgrm: {
      Embeds: {
        process(): void
      }
    }
  }
  type InstagramEmbedInput = Record<string, never>
  interface IntercomApi {
    Intercom: (
      command: "boot" | "update" | "show" | "hide" | "shutdown" | "showNewMessage" | "trackEvent" | "onShow" | "onHide",
      ...args: unknown[]
    ) => unknown
  }
  export function IntercomFacade(props: IntercomFacadeProps & FacadeProps): JSX.Element
  interface IntercomFacadeProps {
    appId: string
  }
  interface IntercomInput {
    appId: string
    apiBase?: string
  }
  interface LatLng {
    lat: number
    lng: number
  }
  interface LeafletApi {
    L: Record<string, any> & {
      map(element: string | Element, options?: Record<string, unknown>): unknown
    }
  }
  interface LeafletInput {
    version?: string
  }
  interface LemonSqueezyApi {
    createLemonSqueezy(): void
    LemonSqueezy: {
      Setup(options: { eventHandler?: (event: { event: string; data?: unknown }) => void }): void
      Refresh(): void
      Url: {
        Open(url: string): void
        Close(): void
      }
    }
  }
  type LemonSqueezyInput = Record<string, never>
  interface LinkedinInsightApi {
    lintrk: (
      command: "track",
      parameters: {
        conversion_id: number
      },
    ) => void
  }
  interface LinkedinInsightInput {
    id: string | number
  }
  interface MaplibreApi {
    maplibregl: Record<string, any> & {
      Map: new (options: Record<string, unknown>) => unknown
    }
  }
  interface MaplibreInput {
    version?: string
  }
  interface MapsFacadeProps {
    apiKey: string
    center: LatLng
    zoom: number
    markers?: LatLng[]
    ratio?: number
  }
  interface MatomoAnalyticsApi {
    _paq: {
      push(command: unknown[]): void
    }
  }
  interface MatomoAnalyticsInput {
    matomoUrl: string
    siteId: string | number
    trackerUrl?: string
  }
  interface MetaPixelApi {
    fbq: Fbq
  }
  interface MetaPixelInput {
    id: string | number
  }
  interface MixpanelApi {
    mixpanel: {
      track(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string): void
      reset(): void
      register(properties: Record<string, unknown>): void
      people: {
        set(properties: Record<string, unknown>): void
      }
      opt_in_tracking(): void
      opt_out_tracking(): void
    }
  }
  interface MixpanelInput {
    token: string
    apiHost?: string
  }
  type NpmApi = Record<string, unknown>
  interface NpmInput {
    packageName: string
    file?: string
    version?: string
    registry?: "jsdelivr" | "unpkg" | "cdnjs"
  }
  interface PaypalApi {
    paypal: {
      Buttons(options: Record<string, unknown>): {
        render(container: string | Element): Promise<void>
        isEligible(): boolean
      }
    } & Record<string, unknown>
  }
  interface PaypalInput {
    clientId: string
    currency?: string
    components?: string[]
  }
  interface PlausibleAnalyticsApi {
    plausible: (event: string, options?: PlausibleEventOptions) => void
  }
  interface PlausibleAnalyticsInput {
    domain: string
    extensions?: string[]
    apiHost?: string
  }
  interface PlausibleEventOptions {
    props?: Record<string, string | number | boolean>
    revenue?: {
      currency: string
      amount: number
    }
    u?: string
    callback?: () => void
  }
  type PostConsentTrigger = "onIdle" | Promise<unknown>
  interface PosthogApi {
    posthog: {
      capture(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string, properties?: Record<string, unknown>): void
      reset(): void
      register(properties: Record<string, unknown>): void
      isFeatureEnabled(flag: string): boolean | undefined
      getFeatureFlag(flag: string): boolean | string | undefined
      opt_in_capturing(): void
      opt_out_capturing(): void
    }
  }
  interface PosthogInput {
    apiKey: string
    region?: "us" | "eu"
    apiHost?: string
    config?: Record<string, unknown>
  }
  interface RedditPixelApi {
    rdt: (command: "init" | "track" | "disableFirstPartyCookies", ...args: unknown[]) => void
  }
  interface RedditPixelInput {
    id: string
  }
  interface RybbitApi {
    rybbit: {
      pageview(): void
      event(name: string, properties?: Record<string, unknown>): void
      identify(userId: string): void
      clearUserId(): void
    }
  }
  interface RybbitInput {
    siteId: string | number
    host?: string
  }
  export function Script<T = unknown>(props: ScriptProps<T>): JSX.Element
  interface ScriptActions<T = unknown> {
    load(): Promise<T | undefined>
    remove(): boolean
    reload(): Promise<T | undefined>
    onLoaded(callback: (value: T | undefined) => void): () => void
    onError(callback: (error: Error) => void): () => void
    warmup(strategy: WarmupStrategy): void
    dispose(): void
  }
  interface ScriptConsent extends Promise<void> {
    accept(categories?: true | Record<string, boolean>): void
    revoke(): void
    for(category: string): Promise<void>
  }
  type ScriptElementTrigger = "visible" | "mouseover" | string[]
  interface ScriptInput {
    src: string
    async?: boolean
    defer?: boolean
    type?: string
    nomodule?: boolean
    integrity?: string
    crossorigin?: "anonymous" | "use-credentials" | false
    referrerpolicy?: ReferrerPolicy
    key?: string
    [data: `data-${string}`]: string
  }
  interface ScriptPage {
    title: string
    path: string
  }
  export interface ScriptProps<T = unknown> extends Omit<ScriptInput, "src"> {
    src: string
    trigger?: ScriptTrigger
    onLoad?: (value: T | undefined) => void
    onReady?: (value: T | undefined) => void
    onError?: (error: Error) => void
  }
  type ScriptRegistryOptions<T = unknown> = Omit<UseScriptOptions<T>, "use">
  type ScriptStatus = "awaitingLoad" | "loading" | "loaded" | "error" | "removed"
  type ScriptTrigger = "client" | "server" | "manual" | Promise<unknown>
  interface ScriptTriggerConsentOptions<Consent = never> {
    consent?: Promise<boolean> | Consent
    postConsentTrigger?: PostConsentTrigger
  }
  interface ScriptTriggerElementOptions<El> {
    trigger: ScriptElementTrigger
    el: El
  }
  interface ScriptTriggerIdleTimeoutOptions {
    timeout?: number
  }
  interface ScriptTriggerInteractionOptions<Target = EventTarget> {
    events?: string[]
    target?: Target
  }
  interface SegmentApi {
    analytics: {
      track(event: string, properties?: Record<string, unknown>): void
      page(name?: string, properties?: Record<string, unknown>): void
      identify(userId: string, traits?: Record<string, unknown>): void
      group(groupId: string, traits?: Record<string, unknown>): void
      alias(userId: string, previousId?: string): void
      reset(): void
    }
  }
  interface SegmentInput {
    writeKey: string
  }
  interface SnapchatPixelApi {
    snaptr: (command: "init" | "track", ...args: unknown[]) => void
  }
  interface SnapchatPixelInput {
    id: string
  }
  interface SpeedcurveApi {
    LUX: {
      send(): void
      init(): void
      addData(name: string, value: string | number | boolean): void
      mark(name: string): void
      measure(name: string, start?: string, end?: string): void
      label?: string
    }
  }
  interface SpeedcurveInput {
    id: string | number
  }
  interface StripeApi {
    Stripe: (publishableKey: string, options?: Record<string, unknown>) => unknown
  }
  type StripeInput = Record<string, never>
  interface TawkApi {
    Tawk_API: {
      maximize(): void
      minimize(): void
      toggle(): void
      popup(): void
      showWidget(): void
      hideWidget(): void
      toggleVisibility(): void
      setAttributes(attributes: Record<string, unknown>, callback?: (error?: unknown) => void): void
      addEvent(name: string, metadata?: Record<string, unknown>, callback?: (error?: unknown) => void): void
      onLoad?: () => void
    }
  }
  interface TawkInput {
    propertyId: string
    widgetId: string
  }
  interface TiktokPixelApi {
    ttq: {
      page(): void
      track(event: string, parameters?: Record<string, unknown>): void
      identify(parameters: Record<string, unknown>): void
      holdConsent(): void
      grantConsent(): void
      revokeConsent(): void
    }
  }
  interface TiktokPixelInput {
    id: string
  }
  interface UmamiAnalyticsApi {
    umami: {
      track(event?: string | Record<string, unknown>, data?: Record<string, unknown>): void
      identify(id: string | Record<string, unknown>, data?: Record<string, unknown>): void
    }
  }
  interface UmamiAnalyticsInput {
    websiteId: string
    hostUrl?: string
    domains?: string[]
  }
  type UseScript<T, S> = ScriptActions<T> & {
    readonly status: S
    readonly proxy: T
  }
  interface UseScriptOptions<T = unknown> {
    trigger?: ScriptTrigger
    use?: () => T | undefined
    warmupStrategy?: false | WarmupStrategy
  }
  type UseScripts<S> = {
    readonly [Name in keyof HamurScripts]?: UseScript<HamurScripts[Name], S>
  }
  interface UsercentricsApi {
    UC_UI: {
      isInitialized(): boolean
      showFirstLayer(): Promise<void>
      showSecondLayer(): Promise<void>
      acceptAllConsents(): Promise<void>
      denyAllConsents(): Promise<void>
      closeCMP(): void
    }
  }
  interface UsercentricsInput {
    id: string
  }
  interface VercelAnalyticsApi {
    va: (event: "event" | "pageview" | "beforeSend", properties?: unknown) => void
  }
  interface VercelAnalyticsInput {
    mode?: "auto" | "development" | "production"
    debug?: boolean
  }
  interface VimeoFacadeProps {
    videoId: string | number
    title?: string
    ratio?: number
  }
  export function VimeoPlayer(props: VimeoFacadeProps & FacadeProps): JSX.Element
  interface VimeoPlayerApi {
    Vimeo: {
      Player: new (element: string | Element, options?: Record<string, unknown>) => unknown
    }
  }
  type VimeoPlayerInput = Record<string, never>
  type WarmupStrategy = "preload" | "preconnect" | "dns-prefetch"
  interface XEmbedApi {
    twttr: {
      widgets: {
        load(element?: Element): void
        createTweet(
          tweetId: string,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
        createTimeline(
          source: Record<string, unknown>,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
      }
      ready(callback: (twttr: unknown) => void): void
    }
  }
  type XEmbedInput = Record<string, never>
  interface XPixelApi {
    twq: (command: "config" | "event", ...args: unknown[]) => void
  }
  interface XPixelInput {
    id: string
  }
  interface YouTubeFacadeProps {
    videoId: string
    title?: string
    playerVars?: Record<string, string | number>
    ratio?: number
    host?: string
  }
  export function YouTubePlayer(props: YouTubeFacadeProps & FacadeProps): JSX.Element
  interface YoutubePlayerApi {
    YT: {
      Player: new (element: string | Element, options: Record<string, unknown>) => unknown
      loaded?: number
      ready?(callback: () => void): void
    }
  }
  type YoutubePlayerInput = Record<string, never>
  export function useScript<T = unknown>(
    input: string | ScriptInput,
    options?: UseScriptOptions<T>,
  ): UseScript<T, Accessor<ScriptStatus>>
  export function useScriptAhrefsAnalytics(
    input: AhrefsAnalyticsInput,
    options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
  ): UseScript<AhrefsAnalyticsApi, Accessor<ScriptStatus>>
  export function useScriptBingUet(
    input: BingUetInput,
    options?: ScriptRegistryOptions<BingUetApi>,
  ): UseScript<BingUetApi, Accessor<ScriptStatus>>
  export function useScriptBlueskyEmbed(
    input?: BlueskyEmbedInput,
    options?: ScriptRegistryOptions<BlueskyEmbedApi>,
  ): UseScript<BlueskyEmbedApi, Accessor<ScriptStatus>>
  export function useScriptCalendly(
    input?: CalendlyInput,
    options?: ScriptRegistryOptions<CalendlyApi>,
  ): UseScript<CalendlyApi, Accessor<ScriptStatus>>
  export function useScriptClarity(
    input: ClarityInput,
    options?: ScriptRegistryOptions<ClarityApi>,
  ): UseScript<ClarityApi, Accessor<ScriptStatus>>
  export function useScriptCloudflareWebAnalytics(
    input: CloudflareWebAnalyticsInput,
    options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
  ): UseScript<CloudflareWebAnalyticsApi, Accessor<ScriptStatus>>
  export function useScriptCrisp(
    input: CrispInput,
    options?: ScriptRegistryOptions<CrispApi>,
  ): UseScript<CrispApi, Accessor<ScriptStatus>>
  export function useScriptDatabuddy(
    input: DatabuddyInput,
    options?: ScriptRegistryOptions<DatabuddyApi>,
  ): UseScript<DatabuddyApi, Accessor<ScriptStatus>>
  export function useScriptEventPage(callback: (page: ScriptPage) => void): void
  export function useScriptFathomAnalytics(
    input: FathomAnalyticsInput,
    options?: ScriptRegistryOptions<FathomAnalyticsApi>,
  ): UseScript<FathomAnalyticsApi, Accessor<ScriptStatus>>
  export function useScriptGoogleAdsense(
    input: GoogleAdsenseInput,
    options?: ScriptRegistryOptions<GoogleAdsenseApi>,
  ): UseScript<GoogleAdsenseApi, Accessor<ScriptStatus>>
  export function useScriptGoogleAnalytics(
    input: GoogleAnalyticsInput,
    options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
  ): UseScript<GoogleAnalyticsApi, Accessor<ScriptStatus>>
  export function useScriptGoogleMaps(
    input: GoogleMapsInput,
    options?: ScriptRegistryOptions<GoogleMapsApi>,
  ): UseScript<GoogleMapsApi, Accessor<ScriptStatus>>
  export function useScriptGoogleRecaptcha(
    input: GoogleRecaptchaInput,
    options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
  ): UseScript<GoogleRecaptchaApi, Accessor<ScriptStatus>>
  export function useScriptGoogleSignIn(
    input: GoogleSignInInput,
    options?: ScriptRegistryOptions<GoogleSignInApi>,
  ): UseScript<GoogleSignInApi, Accessor<ScriptStatus>>
  export function useScriptGoogleTagManager(
    input: GoogleTagManagerInput,
    options?: ScriptRegistryOptions<GoogleTagManagerApi>,
  ): UseScript<GoogleTagManagerApi, Accessor<ScriptStatus>>
  export function useScriptHotjar(
    input: HotjarInput,
    options?: ScriptRegistryOptions<HotjarApi>,
  ): UseScript<HotjarApi, Accessor<ScriptStatus>>
  export function useScriptInstagramEmbed(
    input?: InstagramEmbedInput,
    options?: ScriptRegistryOptions<InstagramEmbedApi>,
  ): UseScript<InstagramEmbedApi, Accessor<ScriptStatus>>
  export function useScriptIntercom(
    input: IntercomInput,
    options?: ScriptRegistryOptions<IntercomApi>,
  ): UseScript<IntercomApi, Accessor<ScriptStatus>>
  export function useScriptLeaflet(
    input?: LeafletInput,
    options?: ScriptRegistryOptions<LeafletApi>,
  ): UseScript<LeafletApi, Accessor<ScriptStatus>>
  export function useScriptLemonSqueezy(
    input?: LemonSqueezyInput,
    options?: ScriptRegistryOptions<LemonSqueezyApi>,
  ): UseScript<LemonSqueezyApi, Accessor<ScriptStatus>>
  export function useScriptLinkedinInsight(
    input: LinkedinInsightInput,
    options?: ScriptRegistryOptions<LinkedinInsightApi>,
  ): UseScript<LinkedinInsightApi, Accessor<ScriptStatus>>
  export function useScriptMaplibre(
    input?: MaplibreInput,
    options?: ScriptRegistryOptions<MaplibreApi>,
  ): UseScript<MaplibreApi, Accessor<ScriptStatus>>
  export function useScriptMatomoAnalytics(
    input: MatomoAnalyticsInput,
    options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
  ): UseScript<MatomoAnalyticsApi, Accessor<ScriptStatus>>
  export function useScriptMetaPixel(
    input: MetaPixelInput,
    options?: ScriptRegistryOptions<MetaPixelApi>,
  ): UseScript<MetaPixelApi, Accessor<ScriptStatus>>
  export function useScriptMixpanel(
    input: MixpanelInput,
    options?: ScriptRegistryOptions<MixpanelApi>,
  ): UseScript<MixpanelApi, Accessor<ScriptStatus>>
  export function useScriptNpm(
    input: NpmInput,
    options?: ScriptRegistryOptions<NpmApi>,
  ): UseScript<NpmApi, Accessor<ScriptStatus>>
  export function useScriptPaypal(
    input: PaypalInput,
    options?: ScriptRegistryOptions<PaypalApi>,
  ): UseScript<PaypalApi, Accessor<ScriptStatus>>
  export function useScriptPlausibleAnalytics(
    input: PlausibleAnalyticsInput,
    options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
  ): UseScript<PlausibleAnalyticsApi, Accessor<ScriptStatus>>
  export function useScriptPosthog(
    input: PosthogInput,
    options?: ScriptRegistryOptions<PosthogApi>,
  ): UseScript<PosthogApi, Accessor<ScriptStatus>>
  export function useScriptRedditPixel(
    input: RedditPixelInput,
    options?: ScriptRegistryOptions<RedditPixelApi>,
  ): UseScript<RedditPixelApi, Accessor<ScriptStatus>>
  export function useScriptRybbit(
    input: RybbitInput,
    options?: ScriptRegistryOptions<RybbitApi>,
  ): UseScript<RybbitApi, Accessor<ScriptStatus>>
  export function useScriptSegment(
    input: SegmentInput,
    options?: ScriptRegistryOptions<SegmentApi>,
  ): UseScript<SegmentApi, Accessor<ScriptStatus>>
  export function useScriptSnapchatPixel(
    input: SnapchatPixelInput,
    options?: ScriptRegistryOptions<SnapchatPixelApi>,
  ): UseScript<SnapchatPixelApi, Accessor<ScriptStatus>>
  export function useScriptSpeedcurve(
    input: SpeedcurveInput,
    options?: ScriptRegistryOptions<SpeedcurveApi>,
  ): UseScript<SpeedcurveApi, Accessor<ScriptStatus>>
  export function useScriptStripe(
    input?: StripeInput,
    options?: ScriptRegistryOptions<StripeApi>,
  ): UseScript<StripeApi, Accessor<ScriptStatus>>
  export function useScriptTawk(
    input: TawkInput,
    options?: ScriptRegistryOptions<TawkApi>,
  ): UseScript<TawkApi, Accessor<ScriptStatus>>
  export function useScriptTiktokPixel(
    input: TiktokPixelInput,
    options?: ScriptRegistryOptions<TiktokPixelApi>,
  ): UseScript<TiktokPixelApi, Accessor<ScriptStatus>>
  export function useScriptTriggerConsent({
    consent,
    postConsentTrigger,
  }?: ScriptTriggerConsentOptions<Accessor<boolean>>): ScriptConsent
  export function useScriptTriggerElement({
    trigger,
    el,
  }: ScriptTriggerElementOptions<Accessor<Element | undefined>>): Promise<void>
  export function useScriptTriggerIdleTimeout(options?: ScriptTriggerIdleTimeoutOptions): Promise<void>
  export function useScriptTriggerInteraction({ events, target }?: ScriptTriggerInteractionOptions): Promise<void>
  export function useScriptUmamiAnalytics(
    input: UmamiAnalyticsInput,
    options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
  ): UseScript<UmamiAnalyticsApi, Accessor<ScriptStatus>>
  export function useScriptUsercentrics(
    input: UsercentricsInput,
    options?: ScriptRegistryOptions<UsercentricsApi>,
  ): UseScript<UsercentricsApi, Accessor<ScriptStatus>>
  export function useScriptVercelAnalytics(
    input?: VercelAnalyticsInput,
    options?: ScriptRegistryOptions<VercelAnalyticsApi>,
  ): UseScript<VercelAnalyticsApi, Accessor<ScriptStatus>>
  export function useScriptVimeoPlayer(
    input?: VimeoPlayerInput,
    options?: ScriptRegistryOptions<VimeoPlayerApi>,
  ): UseScript<VimeoPlayerApi, Accessor<ScriptStatus>>
  export function useScriptXEmbed(
    input?: XEmbedInput,
    options?: ScriptRegistryOptions<XEmbedApi>,
  ): UseScript<XEmbedApi, Accessor<ScriptStatus>>
  export function useScriptXPixel(
    input: XPixelInput,
    options?: ScriptRegistryOptions<XPixelApi>,
  ): UseScript<XPixelApi, Accessor<ScriptStatus>>
  export function useScriptYoutubePlayer(
    input?: YoutubePlayerInput,
    options?: ScriptRegistryOptions<YoutubePlayerApi>,
  ): UseScript<YoutubePlayerApi, Accessor<ScriptStatus>>
  export function useScripts(): UseScripts<Accessor<ScriptStatus>>
}

// @hamur/scripts/html
declare module "@hamur/scripts/html" {
  type AhrefsAnalyticsApi = Record<string, never>
  interface AhrefsAnalyticsInput {
    key: string
  }
  interface BingUetApi {
    uetq: {
      push(command: string, ...args: unknown[]): void
    }
  }
  interface BingUetInput {
    id: string | number
  }
  type BlueskyEmbedApi = Record<string, never>
  type BlueskyEmbedInput = Record<string, never>
  interface CalendlyApi {
    Calendly: {
      initInlineWidget(options: {
        url: string
        parentElement: Element
        prefill?: Record<string, unknown>
        utm?: Record<string, string>
      }): void
      initPopupWidget(options: { url: string; prefill?: Record<string, unknown>; utm?: Record<string, string> }): void
      initBadgeWidget(options: {
        url: string
        text: string
        color: string
        textColor: string
        branding?: boolean
      }): void
      showPopupWidget(url: string): void
      closePopupWidget(): void
    }
  }
  type CalendlyInput = Record<string, never>
  interface ClarityApi {
    clarity: (command: "set" | "event" | "identify" | "consent" | "upgrade", ...args: unknown[]) => void
  }
  interface ClarityInput {
    id: string
  }
  interface CloudflareWebAnalyticsApi {
    __cfBeacon: {
      token: string
      spa?: boolean
    }
  }
  interface CloudflareWebAnalyticsInput {
    token: string
    spa?: boolean
  }
  interface CrispApi {
    $crisp: {
      push(command: unknown[]): void
    }
  }
  export function CrispFacade(props: CrispFacadeProps & FacadeProps): string
  interface CrispFacadeProps {
    websiteId: string
  }
  interface CrispInput {
    id: string
  }
  interface DatabuddyApi {
    databuddy: {
      track(event: string, properties?: Record<string, unknown>): void
      screenView(properties?: Record<string, unknown>): void
    }
  }
  interface DatabuddyInput {
    clientId: string
  }
  export interface FacadeProps {
    trigger?: FacadeTriggerName
    placeholder?: string
    loading?: string
    error?: string
  }
  type FacadeTriggerName = "click" | "visible" | "mouseover"
  interface FathomAnalyticsApi {
    fathom: {
      trackPageview(options?: { url?: string; referrer?: string }): void
      trackEvent(
        name: string,
        options?: {
          _value?: number
        },
      ): void
      blockTrackingForMe(): void
      enableTrackingForMe(): void
    }
  }
  interface FathomAnalyticsInput {
    site: string
    spa?: "auto" | "history" | "hash"
    honorDNT?: boolean
  }
  interface Fbq {
    (command: "init", pixelId: string, userData?: Record<string, unknown>): void
    (command: "track", event: string, parameters?: Record<string, unknown>): void
    (command: "trackCustom", event: string, parameters?: Record<string, unknown>): void
    (command: "consent", action: "grant" | "revoke"): void
  }
  interface GoogleAdsenseApi {
    adsbygoogle: {
      push(parameters: Record<string, unknown>): number
    }
  }
  interface GoogleAdsenseInput {
    client: string
  }
  export function GoogleAnalytics({ id, trigger }: GoogleAnalyticsProps): string
  interface GoogleAnalyticsApi {
    gtag: Gtag
    dataLayer: unknown[]
  }
  interface GoogleAnalyticsInput {
    id: string
    l?: string
  }
  export interface GoogleAnalyticsProps {
    id: string
    trigger?: ScriptTrigger
  }
  export function GoogleMaps(props: MapsFacadeProps & FacadeProps): string
  interface GoogleMapsApi {
    maps: {
      importLibrary(name: string): Promise<unknown>
    } & Record<string, unknown>
  }
  interface GoogleMapsInput {
    apiKey: string
    libraries?: string[]
    language?: string
    region?: string
  }
  interface GoogleRecaptchaApi {
    grecaptcha: {
      ready(callback: () => void): void
      execute(
        siteKey: string,
        options: {
          action: string
        },
      ): Promise<string>
      render(container: string | Element, parameters: Record<string, unknown>): number
      getResponse(widgetId?: number): string
      reset(widgetId?: number): void
    }
  }
  interface GoogleRecaptchaInput {
    siteKey: string
    version?: "v2" | "v3"
    hl?: string
  }
  interface GoogleSignInApi {
    google: {
      accounts: {
        id: {
          initialize(
            config: {
              callback?: (response: { credential: string; select_by: string }) => void
              client_id?: string
            } & Record<string, unknown>,
          ): void
          renderButton(parent: Element, options: Record<string, unknown>): void
          prompt(listener?: (notification: unknown) => void): void
          cancel(): void
          disableAutoSelect(): void
          revoke(hint: string, done?: (response: unknown) => void): void
        }
      }
    }
  }
  interface GoogleSignInInput {
    clientId: string
  }
  export function GoogleTagManager({ id, trigger }: GoogleTagManagerProps): string
  interface GoogleTagManagerApi {
    dataLayer: unknown[]
  }
  interface GoogleTagManagerInput {
    id: string
    l?: string
    auth?: string
    preview?: string
  }
  export interface GoogleTagManagerProps {
    id: string
    trigger?: ScriptTrigger
  }
  interface Gtag {
    (command: "js", date: Date): void
    (command: "config", targetId: string, params?: Record<string, unknown>): void
    (command: "event", name: string, params?: Record<string, unknown>): void
    (command: "set", params: Record<string, unknown>): void
    (command: "consent", mode: "default" | "update", params: Record<string, "granted" | "denied">): void
    (command: "get", targetId: string, field: string, callback: (value: unknown) => void): void
  }
  interface HamurScripts {}
  interface HotjarApi {
    hj: (command: "event" | "identify" | "stateChange", ...args: unknown[]) => void
  }
  interface HotjarInput {
    id: string | number
    sv?: number
  }
  export interface HtmlScriptStatus {
    get(): ScriptStatus
    subscribe(callback: (status: ScriptStatus) => void): () => void
  }
  interface InstagramEmbedApi {
    instgrm: {
      Embeds: {
        process(): void
      }
    }
  }
  type InstagramEmbedInput = Record<string, never>
  interface IntercomApi {
    Intercom: (
      command: "boot" | "update" | "show" | "hide" | "shutdown" | "showNewMessage" | "trackEvent" | "onShow" | "onHide",
      ...args: unknown[]
    ) => unknown
  }
  export function IntercomFacade(props: IntercomFacadeProps & FacadeProps): string
  interface IntercomFacadeProps {
    appId: string
  }
  interface IntercomInput {
    appId: string
    apiBase?: string
  }
  interface LatLng {
    lat: number
    lng: number
  }
  interface LeafletApi {
    L: Record<string, any> & {
      map(element: string | Element, options?: Record<string, unknown>): unknown
    }
  }
  interface LeafletInput {
    version?: string
  }
  interface LemonSqueezyApi {
    createLemonSqueezy(): void
    LemonSqueezy: {
      Setup(options: { eventHandler?: (event: { event: string; data?: unknown }) => void }): void
      Refresh(): void
      Url: {
        Open(url: string): void
        Close(): void
      }
    }
  }
  type LemonSqueezyInput = Record<string, never>
  interface LinkedinInsightApi {
    lintrk: (
      command: "track",
      parameters: {
        conversion_id: number
      },
    ) => void
  }
  interface LinkedinInsightInput {
    id: string | number
  }
  interface MaplibreApi {
    maplibregl: Record<string, any> & {
      Map: new (options: Record<string, unknown>) => unknown
    }
  }
  interface MaplibreInput {
    version?: string
  }
  interface MapsFacadeProps {
    apiKey: string
    center: LatLng
    zoom: number
    markers?: LatLng[]
    ratio?: number
  }
  interface MatomoAnalyticsApi {
    _paq: {
      push(command: unknown[]): void
    }
  }
  interface MatomoAnalyticsInput {
    matomoUrl: string
    siteId: string | number
    trackerUrl?: string
  }
  interface MetaPixelApi {
    fbq: Fbq
  }
  interface MetaPixelInput {
    id: string | number
  }
  interface MixpanelApi {
    mixpanel: {
      track(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string): void
      reset(): void
      register(properties: Record<string, unknown>): void
      people: {
        set(properties: Record<string, unknown>): void
      }
      opt_in_tracking(): void
      opt_out_tracking(): void
    }
  }
  interface MixpanelInput {
    token: string
    apiHost?: string
  }
  type NpmApi = Record<string, unknown>
  interface NpmInput {
    packageName: string
    file?: string
    version?: string
    registry?: "jsdelivr" | "unpkg" | "cdnjs"
  }
  interface PaypalApi {
    paypal: {
      Buttons(options: Record<string, unknown>): {
        render(container: string | Element): Promise<void>
        isEligible(): boolean
      }
    } & Record<string, unknown>
  }
  interface PaypalInput {
    clientId: string
    currency?: string
    components?: string[]
  }
  interface PlausibleAnalyticsApi {
    plausible: (event: string, options?: PlausibleEventOptions) => void
  }
  interface PlausibleAnalyticsInput {
    domain: string
    extensions?: string[]
    apiHost?: string
  }
  interface PlausibleEventOptions {
    props?: Record<string, string | number | boolean>
    revenue?: {
      currency: string
      amount: number
    }
    u?: string
    callback?: () => void
  }
  type PostConsentTrigger = "onIdle" | Promise<unknown>
  interface PosthogApi {
    posthog: {
      capture(event: string, properties?: Record<string, unknown>): void
      identify(distinctId: string, properties?: Record<string, unknown>): void
      reset(): void
      register(properties: Record<string, unknown>): void
      isFeatureEnabled(flag: string): boolean | undefined
      getFeatureFlag(flag: string): boolean | string | undefined
      opt_in_capturing(): void
      opt_out_capturing(): void
    }
  }
  interface PosthogInput {
    apiKey: string
    region?: "us" | "eu"
    apiHost?: string
    config?: Record<string, unknown>
  }
  interface RedditPixelApi {
    rdt: (command: "init" | "track" | "disableFirstPartyCookies", ...args: unknown[]) => void
  }
  interface RedditPixelInput {
    id: string
  }
  interface RybbitApi {
    rybbit: {
      pageview(): void
      event(name: string, properties?: Record<string, unknown>): void
      identify(userId: string): void
      clearUserId(): void
    }
  }
  interface RybbitInput {
    siteId: string | number
    host?: string
  }
  export function Script<T = unknown>({ trigger, onLoad, onReady, onError, ...input }: ScriptProps<T>): string
  interface ScriptActions<T = unknown> {
    load(): Promise<T | undefined>
    remove(): boolean
    reload(): Promise<T | undefined>
    onLoaded(callback: (value: T | undefined) => void): () => void
    onError(callback: (error: Error) => void): () => void
    warmup(strategy: WarmupStrategy): void
    dispose(): void
  }
  interface ScriptConsent extends Promise<void> {
    accept(categories?: true | Record<string, boolean>): void
    revoke(): void
    for(category: string): Promise<void>
  }
  type ScriptElementTrigger = "visible" | "mouseover" | string[]
  interface ScriptInput {
    src: string
    async?: boolean
    defer?: boolean
    type?: string
    nomodule?: boolean
    integrity?: string
    crossorigin?: "anonymous" | "use-credentials" | false
    referrerpolicy?: ReferrerPolicy
    key?: string
    [data: `data-${string}`]: string
  }
  interface ScriptPage {
    title: string
    path: string
  }
  export interface ScriptProps<T = unknown> extends Omit<ScriptInput, "src"> {
    src: string
    trigger?: ScriptTrigger
    onLoad?: (value: T | undefined) => void
    onReady?: (value: T | undefined) => void
    onError?: (error: Error) => void
  }
  type ScriptRegistryOptions<T = unknown> = Omit<UseScriptOptions<T>, "use">
  type ScriptStatus = "awaitingLoad" | "loading" | "loaded" | "error" | "removed"
  type ScriptTrigger = "client" | "server" | "manual" | Promise<unknown>
  interface ScriptTriggerConsentOptions<Consent = never> {
    consent?: Promise<boolean> | Consent
    postConsentTrigger?: PostConsentTrigger
  }
  interface ScriptTriggerElementOptions<El> {
    trigger: ScriptElementTrigger
    el: El
  }
  interface ScriptTriggerIdleTimeoutOptions {
    timeout?: number
  }
  interface ScriptTriggerInteractionOptions<Target = EventTarget> {
    events?: string[]
    target?: Target
  }
  interface SegmentApi {
    analytics: {
      track(event: string, properties?: Record<string, unknown>): void
      page(name?: string, properties?: Record<string, unknown>): void
      identify(userId: string, traits?: Record<string, unknown>): void
      group(groupId: string, traits?: Record<string, unknown>): void
      alias(userId: string, previousId?: string): void
      reset(): void
    }
  }
  interface SegmentInput {
    writeKey: string
  }
  interface SnapchatPixelApi {
    snaptr: (command: "init" | "track", ...args: unknown[]) => void
  }
  interface SnapchatPixelInput {
    id: string
  }
  interface SpeedcurveApi {
    LUX: {
      send(): void
      init(): void
      addData(name: string, value: string | number | boolean): void
      mark(name: string): void
      measure(name: string, start?: string, end?: string): void
      label?: string
    }
  }
  interface SpeedcurveInput {
    id: string | number
  }
  interface StripeApi {
    Stripe: (publishableKey: string, options?: Record<string, unknown>) => unknown
  }
  type StripeInput = Record<string, never>
  interface TawkApi {
    Tawk_API: {
      maximize(): void
      minimize(): void
      toggle(): void
      popup(): void
      showWidget(): void
      hideWidget(): void
      toggleVisibility(): void
      setAttributes(attributes: Record<string, unknown>, callback?: (error?: unknown) => void): void
      addEvent(name: string, metadata?: Record<string, unknown>, callback?: (error?: unknown) => void): void
      onLoad?: () => void
    }
  }
  interface TawkInput {
    propertyId: string
    widgetId: string
  }
  interface TiktokPixelApi {
    ttq: {
      page(): void
      track(event: string, parameters?: Record<string, unknown>): void
      identify(parameters: Record<string, unknown>): void
      holdConsent(): void
      grantConsent(): void
      revokeConsent(): void
    }
  }
  interface TiktokPixelInput {
    id: string
  }
  interface UmamiAnalyticsApi {
    umami: {
      track(event?: string | Record<string, unknown>, data?: Record<string, unknown>): void
      identify(id: string | Record<string, unknown>, data?: Record<string, unknown>): void
    }
  }
  interface UmamiAnalyticsInput {
    websiteId: string
    hostUrl?: string
    domains?: string[]
  }
  type UseScript<T, S> = ScriptActions<T> & {
    readonly status: S
    readonly proxy: T
  }
  interface UseScriptOptions<T = unknown> {
    trigger?: ScriptTrigger
    use?: () => T | undefined
    warmupStrategy?: false | WarmupStrategy
  }
  type UseScripts<S> = {
    readonly [Name in keyof HamurScripts]?: UseScript<HamurScripts[Name], S>
  }
  interface UsercentricsApi {
    UC_UI: {
      isInitialized(): boolean
      showFirstLayer(): Promise<void>
      showSecondLayer(): Promise<void>
      acceptAllConsents(): Promise<void>
      denyAllConsents(): Promise<void>
      closeCMP(): void
    }
  }
  interface UsercentricsInput {
    id: string
  }
  interface VercelAnalyticsApi {
    va: (event: "event" | "pageview" | "beforeSend", properties?: unknown) => void
  }
  interface VercelAnalyticsInput {
    mode?: "auto" | "development" | "production"
    debug?: boolean
  }
  interface VimeoFacadeProps {
    videoId: string | number
    title?: string
    ratio?: number
  }
  export function VimeoPlayer(props: VimeoFacadeProps & FacadeProps): string
  interface VimeoPlayerApi {
    Vimeo: {
      Player: new (element: string | Element, options?: Record<string, unknown>) => unknown
    }
  }
  type VimeoPlayerInput = Record<string, never>
  type WarmupStrategy = "preload" | "preconnect" | "dns-prefetch"
  interface XEmbedApi {
    twttr: {
      widgets: {
        load(element?: Element): void
        createTweet(
          tweetId: string,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
        createTimeline(
          source: Record<string, unknown>,
          container: Element,
          options?: Record<string, unknown>,
        ): Promise<Element | undefined>
      }
      ready(callback: (twttr: unknown) => void): void
    }
  }
  type XEmbedInput = Record<string, never>
  interface XPixelApi {
    twq: (command: "config" | "event", ...args: unknown[]) => void
  }
  interface XPixelInput {
    id: string
  }
  interface YouTubeFacadeProps {
    videoId: string
    title?: string
    playerVars?: Record<string, string | number>
    ratio?: number
    host?: string
  }
  export function YouTubePlayer(props: YouTubeFacadeProps & FacadeProps): string
  interface YoutubePlayerApi {
    YT: {
      Player: new (element: string | Element, options: Record<string, unknown>) => unknown
      loaded?: number
      ready?(callback: () => void): void
    }
  }
  type YoutubePlayerInput = Record<string, never>
  export function useScript<T = unknown>(
    input: string | ScriptInput,
    options?: UseScriptOptions<T>,
  ): UseScript<T, HtmlScriptStatus>
  export function useScriptAhrefsAnalytics(
    input: AhrefsAnalyticsInput,
    options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
  ): UseScript<AhrefsAnalyticsApi, HtmlScriptStatus>
  export function useScriptBingUet(
    input: BingUetInput,
    options?: ScriptRegistryOptions<BingUetApi>,
  ): UseScript<BingUetApi, HtmlScriptStatus>
  export function useScriptBlueskyEmbed(
    input?: BlueskyEmbedInput,
    options?: ScriptRegistryOptions<BlueskyEmbedApi>,
  ): UseScript<BlueskyEmbedApi, HtmlScriptStatus>
  export function useScriptCalendly(
    input?: CalendlyInput,
    options?: ScriptRegistryOptions<CalendlyApi>,
  ): UseScript<CalendlyApi, HtmlScriptStatus>
  export function useScriptClarity(
    input: ClarityInput,
    options?: ScriptRegistryOptions<ClarityApi>,
  ): UseScript<ClarityApi, HtmlScriptStatus>
  export function useScriptCloudflareWebAnalytics(
    input: CloudflareWebAnalyticsInput,
    options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
  ): UseScript<CloudflareWebAnalyticsApi, HtmlScriptStatus>
  export function useScriptCrisp(
    input: CrispInput,
    options?: ScriptRegistryOptions<CrispApi>,
  ): UseScript<CrispApi, HtmlScriptStatus>
  export function useScriptDatabuddy(
    input: DatabuddyInput,
    options?: ScriptRegistryOptions<DatabuddyApi>,
  ): UseScript<DatabuddyApi, HtmlScriptStatus>
  export function useScriptEventPage(callback: (page: ScriptPage) => void): void
  export function useScriptFathomAnalytics(
    input: FathomAnalyticsInput,
    options?: ScriptRegistryOptions<FathomAnalyticsApi>,
  ): UseScript<FathomAnalyticsApi, HtmlScriptStatus>
  export function useScriptGoogleAdsense(
    input: GoogleAdsenseInput,
    options?: ScriptRegistryOptions<GoogleAdsenseApi>,
  ): UseScript<GoogleAdsenseApi, HtmlScriptStatus>
  export function useScriptGoogleAnalytics(
    input: GoogleAnalyticsInput,
    options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
  ): UseScript<GoogleAnalyticsApi, HtmlScriptStatus>
  export function useScriptGoogleMaps(
    input: GoogleMapsInput,
    options?: ScriptRegistryOptions<GoogleMapsApi>,
  ): UseScript<GoogleMapsApi, HtmlScriptStatus>
  export function useScriptGoogleRecaptcha(
    input: GoogleRecaptchaInput,
    options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
  ): UseScript<GoogleRecaptchaApi, HtmlScriptStatus>
  export function useScriptGoogleSignIn(
    input: GoogleSignInInput,
    options?: ScriptRegistryOptions<GoogleSignInApi>,
  ): UseScript<GoogleSignInApi, HtmlScriptStatus>
  export function useScriptGoogleTagManager(
    input: GoogleTagManagerInput,
    options?: ScriptRegistryOptions<GoogleTagManagerApi>,
  ): UseScript<GoogleTagManagerApi, HtmlScriptStatus>
  export function useScriptHotjar(
    input: HotjarInput,
    options?: ScriptRegistryOptions<HotjarApi>,
  ): UseScript<HotjarApi, HtmlScriptStatus>
  export function useScriptInstagramEmbed(
    input?: InstagramEmbedInput,
    options?: ScriptRegistryOptions<InstagramEmbedApi>,
  ): UseScript<InstagramEmbedApi, HtmlScriptStatus>
  export function useScriptIntercom(
    input: IntercomInput,
    options?: ScriptRegistryOptions<IntercomApi>,
  ): UseScript<IntercomApi, HtmlScriptStatus>
  export function useScriptLeaflet(
    input?: LeafletInput,
    options?: ScriptRegistryOptions<LeafletApi>,
  ): UseScript<LeafletApi, HtmlScriptStatus>
  export function useScriptLemonSqueezy(
    input?: LemonSqueezyInput,
    options?: ScriptRegistryOptions<LemonSqueezyApi>,
  ): UseScript<LemonSqueezyApi, HtmlScriptStatus>
  export function useScriptLinkedinInsight(
    input: LinkedinInsightInput,
    options?: ScriptRegistryOptions<LinkedinInsightApi>,
  ): UseScript<LinkedinInsightApi, HtmlScriptStatus>
  export function useScriptMaplibre(
    input?: MaplibreInput,
    options?: ScriptRegistryOptions<MaplibreApi>,
  ): UseScript<MaplibreApi, HtmlScriptStatus>
  export function useScriptMatomoAnalytics(
    input: MatomoAnalyticsInput,
    options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
  ): UseScript<MatomoAnalyticsApi, HtmlScriptStatus>
  export function useScriptMetaPixel(
    input: MetaPixelInput,
    options?: ScriptRegistryOptions<MetaPixelApi>,
  ): UseScript<MetaPixelApi, HtmlScriptStatus>
  export function useScriptMixpanel(
    input: MixpanelInput,
    options?: ScriptRegistryOptions<MixpanelApi>,
  ): UseScript<MixpanelApi, HtmlScriptStatus>
  export function useScriptNpm(
    input: NpmInput,
    options?: ScriptRegistryOptions<NpmApi>,
  ): UseScript<NpmApi, HtmlScriptStatus>
  export function useScriptPaypal(
    input: PaypalInput,
    options?: ScriptRegistryOptions<PaypalApi>,
  ): UseScript<PaypalApi, HtmlScriptStatus>
  export function useScriptPlausibleAnalytics(
    input: PlausibleAnalyticsInput,
    options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
  ): UseScript<PlausibleAnalyticsApi, HtmlScriptStatus>
  export function useScriptPosthog(
    input: PosthogInput,
    options?: ScriptRegistryOptions<PosthogApi>,
  ): UseScript<PosthogApi, HtmlScriptStatus>
  export function useScriptRedditPixel(
    input: RedditPixelInput,
    options?: ScriptRegistryOptions<RedditPixelApi>,
  ): UseScript<RedditPixelApi, HtmlScriptStatus>
  export function useScriptRybbit(
    input: RybbitInput,
    options?: ScriptRegistryOptions<RybbitApi>,
  ): UseScript<RybbitApi, HtmlScriptStatus>
  export function useScriptSegment(
    input: SegmentInput,
    options?: ScriptRegistryOptions<SegmentApi>,
  ): UseScript<SegmentApi, HtmlScriptStatus>
  export function useScriptSnapchatPixel(
    input: SnapchatPixelInput,
    options?: ScriptRegistryOptions<SnapchatPixelApi>,
  ): UseScript<SnapchatPixelApi, HtmlScriptStatus>
  export function useScriptSpeedcurve(
    input: SpeedcurveInput,
    options?: ScriptRegistryOptions<SpeedcurveApi>,
  ): UseScript<SpeedcurveApi, HtmlScriptStatus>
  export function useScriptStripe(
    input?: StripeInput,
    options?: ScriptRegistryOptions<StripeApi>,
  ): UseScript<StripeApi, HtmlScriptStatus>
  export function useScriptTawk(
    input: TawkInput,
    options?: ScriptRegistryOptions<TawkApi>,
  ): UseScript<TawkApi, HtmlScriptStatus>
  export function useScriptTiktokPixel(
    input: TiktokPixelInput,
    options?: ScriptRegistryOptions<TiktokPixelApi>,
  ): UseScript<TiktokPixelApi, HtmlScriptStatus>
  export function useScriptTriggerConsent({
    consent,
    postConsentTrigger,
  }?: ScriptTriggerConsentOptions<{
    get(): boolean
    subscribe(callback: (value: boolean) => void): () => void
  }>): ScriptConsent
  export function useScriptTriggerElement({ trigger, el }: ScriptTriggerElementOptions<Element | string>): Promise<void>
  export function useScriptTriggerIdleTimeout(options?: ScriptTriggerIdleTimeoutOptions): Promise<void>
  export function useScriptTriggerInteraction({
    events,
    target,
  }?: ScriptTriggerInteractionOptions<EventTarget | string>): Promise<void>
  export function useScriptUmamiAnalytics(
    input: UmamiAnalyticsInput,
    options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
  ): UseScript<UmamiAnalyticsApi, HtmlScriptStatus>
  export function useScriptUsercentrics(
    input: UsercentricsInput,
    options?: ScriptRegistryOptions<UsercentricsApi>,
  ): UseScript<UsercentricsApi, HtmlScriptStatus>
  export function useScriptVercelAnalytics(
    input?: VercelAnalyticsInput,
    options?: ScriptRegistryOptions<VercelAnalyticsApi>,
  ): UseScript<VercelAnalyticsApi, HtmlScriptStatus>
  export function useScriptVimeoPlayer(
    input?: VimeoPlayerInput,
    options?: ScriptRegistryOptions<VimeoPlayerApi>,
  ): UseScript<VimeoPlayerApi, HtmlScriptStatus>
  export function useScriptXEmbed(
    input?: XEmbedInput,
    options?: ScriptRegistryOptions<XEmbedApi>,
  ): UseScript<XEmbedApi, HtmlScriptStatus>
  export function useScriptXPixel(
    input: XPixelInput,
    options?: ScriptRegistryOptions<XPixelApi>,
  ): UseScript<XPixelApi, HtmlScriptStatus>
  export function useScriptYoutubePlayer(
    input?: YoutubePlayerInput,
    options?: ScriptRegistryOptions<YoutubePlayerApi>,
  ): UseScript<YoutubePlayerApi, HtmlScriptStatus>
  export function useScripts(): UseScripts<HtmlScriptStatus>
}

// @hamur/scripts/devtools
declare module "@hamur/scripts/devtools" {
  const _default: import("hamur/app").DevtoolsApp
  export { _default as default }
}

// @hamur/scripts/diagnostics
declare module "@hamur/scripts/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6301: {
      readonly title: "A scripts option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6302: {
      readonly title: "Two scripts entries load one script"
      readonly message: "scripts.globals.{name} loads {key}, as {other} does; a script is loaded once, under one name"
      readonly cause: "Two entries of `scripts` load one script. A script is loaded once, under one name."
      readonly fix: "Keep one entry."
    }
    readonly HAMUR_E6303: {
      readonly title: "A scripts.globals name is also a scripts.registry name"
      readonly message: "{path} is also a scripts.registry name; a name loads one script"
      readonly cause: "A name in `scripts.globals` is also a name in `scripts.registry`."
      readonly fix: "Rename one."
    }
    readonly HAMUR_E6304: {
      readonly title: "Two scripts.globals names are overridden by one environment variable"
      readonly message: "scripts.globals.{other} and scripts.globals.{name} are both overridden by {variable}; rename one"
      readonly cause: "Two names in `scripts.globals` are overridden by the same environment variable."
      readonly fix: "Rename one name."
      readonly retired: true
    }
    readonly HAMUR_E6305: {
      readonly title: "A scripts.bundle URL cannot be downloaded"
      readonly message: "scripts.bundle {url}: could not download ({result})"
      readonly cause: "A URL in `scripts.bundle` cannot be downloaded."
      readonly fix: "Check the URL and the network."
    }
    readonly HAMUR_E6306: {
      readonly title: "A bundled script does not match its integrity pin"
      readonly message: "scripts.bundle {url}: the downloaded file does not match the integrity {pin}"
      readonly cause: "The file downloaded for `scripts.bundle` does not match the integrity value given for it."
      readonly fix: "Fix the integrity value, or the URL."
    }
    readonly HAMUR_E6307: {
      readonly title: "A script proxy entry has an invalid vendor"
      readonly message: "scripts: {name}.proxy.vendor {vendor} must match /^[a-z0-9][a-z0-9-]*$/"
      readonly cause: "A script proxy entry has a `vendor` that is not lowercase letters, digits and `-`."
      readonly fix: "Fix the vendor."
    }
    readonly HAMUR_E6308: {
      readonly title: "Two script entries proxy one vendor"
      readonly message: 'scripts: {other} and {name} both proxy "{vendor}"; a vendor is one entry'
      readonly cause: "A vendor's proxy is one route under the app's origin, so two entries proxying it would claim the same path."
      readonly fix: "Keep one."
    }
    readonly HAMUR_E6309: {
      readonly title: "A scripts:registry entry has the wrong shape"
      readonly message: "scripts:registry: entries[{name}] must be a registry entry {{ name, schema, script, use, trigger, hosts }}"
      readonly cause: "An entry added with the `scripts:registry` hook is not `{ name, schema, script, use, trigger, hosts }`."
      readonly fix: "Write it in that shape."
    }
    readonly HAMUR_E6310: {
      readonly title: "A scripts:registry entry has no from"
      readonly message: "scripts.registry.{name} names an entry added by scripts:registry without from; set from to the module that default-exports it, which the client imports"
      readonly cause: "A `scripts.registry` name uses an entry added by `scripts:registry` without `from`."
      readonly fix: "Set `from` to the module that default-exports the entry, which the client imports."
    }
    readonly HAMUR_E6311: {
      readonly title: "A scripts:registry entry has a relative from"
      readonly message: "scripts:registry: entries[{name}].from {from} must be an absolute path or a package specifier"
      readonly cause: "An entry of the `scripts:registry` hook has a `from` that is a relative path."
      readonly fix: "Use an absolute path or a package name."
    }
    readonly HAMUR_W6312: {
      readonly title: "The scripts collection proxy needs a server preset"
      readonly message: "the collection proxy needs a server preset"
      readonly cause: "The scripts collection proxy needs a server, and the preset has none."
      readonly fix: "Use a server preset."
    }
    readonly HAMUR_E6313: {
      readonly title: "A script proxy entry has an invalid upstream"
      readonly message: "scripts: {name}.proxy.upstream must be a list of https URLs"
      readonly cause: "A script proxy entry has an `upstream` that is not a list of https URLs."
      readonly fix: "Fix the upstream."
    }
    readonly HAMUR_E6314: {
      readonly title: "A script facade prop is not valid"
      readonly message: "scripts: {subject} must be {expected} (got {shown})"
      readonly cause: "A prop of `YouTubePlayer`, `VimeoPlayer`, `GoogleMaps`, `Intercom` or `Crisp` has a value the facade cannot use. The message names the prop."
      readonly fix: "Fix the prop as the message says."
    }
    readonly HAMUR_E6315: {
      readonly title: "A script facade trigger is not valid"
      readonly message: "scripts: {component} trigger must be {allowed} (got {shown})"
      readonly cause: "The `trigger` of a script facade is not `click`, `visible`, `mouseover` or a Promise, or is a Promise in the html adapter."
      readonly fix: "Use one of the names the message lists."
    }
    readonly HAMUR_E6316: {
      readonly title: "scripts.globals is not valid"
      readonly message: "scripts: {path} must be {expected} or false (got {shown})"
      readonly cause: "`scripts.globals` is not an object or `false`, or an entry is not `{ src }` or `false`. The message names the entry."
      readonly fix: "Write `{ name: { src } }`, or `false`."
    }
    readonly HAMUR_E6317: {
      readonly title: "A script src is empty or not a string"
      readonly message: "scripts: {subject} must be a non-empty string (got {shown})"
      readonly cause: "The `src` of a script is not a non-empty string."
      readonly fix: "Pass a non-empty string."
    }
    readonly HAMUR_E6318: {
      readonly title: "The schema of a registry entry is asynchronous"
      readonly message: "{label}: the schema of a registry entry must validate synchronously"
      readonly cause: "The schema of a script registry entry returned a Promise."
      readonly fix: "Use a schema that validates synchronously."
    }
    readonly HAMUR_E6319: {
      readonly title: "A script input does not match the schema of its registry entry"
      readonly message: "{label} has an invalid input: {issue}"
      readonly cause: "The options given to a registry script do not match the schema of the entry. The message gives the issue the schema reported."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6320: {
      readonly title: "A script has integrity and crossorigin false"
      readonly message: "scripts: {src} has integrity and crossorigin: false; a cross-origin script is checked only with CORS"
      readonly cause: "A cross-origin script has an `integrity` and `crossorigin: false`, so the browser could not check it."
      readonly fix: "Remove `crossorigin: false`, or the `integrity`."
    }
    readonly HAMUR_E6321: {
      readonly title: "A script trigger is not valid"
      readonly message: 'scripts: trigger must be "client", "server", "manual" or a Promise (got {shown})'
      readonly cause: "The `trigger` of a script is not one of the names or a Promise."
      readonly fix: "Use `client`, `server`, `manual` or a Promise."
    }
    readonly HAMUR_E6322: {
      readonly title: "One script key names two scripts"
      readonly message: "scripts: key {key} is used for {first} and {second}; a key names one script"
      readonly cause: "Two scripts with different `src` were given the same `key`."
      readonly fix: "Give each script its own key."
    }
    readonly HAMUR_E6323: {
      readonly title: "A script warmupStrategy is not valid"
      readonly message: 'scripts: warmupStrategy must be false, "preload", "preconnect" or "dns-prefetch" (got {shown})'
      readonly cause: "The `warmupStrategy` of a script is not one of the allowed values."
      readonly fix: "Use `false`, `preload`, `preconnect` or `dns-prefetch`."
    }
    readonly HAMUR_E6324: {
      readonly title: "postConsentTrigger is not valid"
      readonly message: 'scripts: postConsentTrigger must be "onIdle" or a Promise (got {shown})'
      readonly cause: "The `postConsentTrigger` of a consent gate is not `onIdle` or a Promise."
      readonly fix: "Use `onIdle` or a Promise."
    }
    readonly HAMUR_E6325: {
      readonly title: "A consent object is not the one useScriptTriggerConsent returns"
      readonly message: "scripts: the consent object must be the one useScriptTriggerConsent returns"
      readonly cause: "A function that takes a consent object got another value."
      readonly fix: "Pass what `useScriptTriggerConsent` returned."
    }
    readonly HAMUR_E6326: {
      readonly title: "The npm source has no version or file for cdnjs"
      readonly message: 'scripts: npm needs version and file with registry "cdnjs"'
      readonly cause: "A script of the `npm` source uses the `cdnjs` registry without `version` or `file`."
      readonly fix: "Pass both `version` and `file`."
    }
    readonly HAMUR_E6327: {
      readonly title: "The YouTubePlayer host is not a URL"
      readonly message: "scripts: YouTubePlayer host {problem}"
      readonly cause: "The `host` of `YouTubePlayer` is not an absolute http or https URL."
      readonly fix: "Pass an absolute http or https URL."
    }
    readonly HAMUR_E6328: {
      readonly title: "A script src is not an absolute URL or a path"
      readonly message: 'scripts: {subject} must be an absolute http or https URL, or start with "/"'
      readonly cause: "The `src` of a script is not an absolute http or https URL and does not start with `/`."
      readonly fix: "Use an absolute http or https URL, or a path that starts with `/`."
    }
    readonly HAMUR_E6329: {
      readonly title: "A scripts option has an invalid value (value not accepted)"
      readonly message: "{subject} {value} is not {expected}"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6330: {
      readonly title: "A scripts option has an invalid value (unknown option)"
      readonly message: "{subject} is not an option; use {allowed}"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6331: {
      readonly title: "A scripts option has an invalid value (value breaks a rule)"
      readonly message: "{subject} {value} must be {expected}"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6332: {
      readonly title: "A scripts option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6333: {
      readonly title: "A scripts option has an invalid value (….… is not a flag; cookie and authorization are always removed)"
      readonly message: "{path}.{key} is not a flag; cookie and authorization are always removed"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6334: {
      readonly title: "A scripts option has an invalid value (….… is not a flag; use …)"
      readonly message: "{path}.{key} is not a flag; use {PRIVACY_FLAGS}"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6335: {
      readonly title: "A scripts option has an invalid value (….… is not a script attribute; use … or data-*)"
      readonly message: "{path}.{key} is not a script attribute; use {INPUT_KEYS} or data-*"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6336: {
      readonly title: "A scripts option has an invalid value (… is not a URL or a registry name that can be bundled)"
      readonly message: "{path} is not a URL or a registry name that can be bundled"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6337: {
      readonly title: "A scripts option has an invalid value (missing requirement)"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6338: {
      readonly title: "A scripts option has an invalid value (… gives …, which is not an https URL)"
      readonly message: "{path} gives {src}, which is not an https URL"
      readonly cause: "A `scripts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
  }
}
