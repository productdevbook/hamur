import { useApp, useServerHead } from "@hamur/adapter-html"
import { consentOf, followConsent, readConsent } from "../runtime/consent.ts"
import { onPageRendered } from "../runtime/page-event.ts"
import { facadeHead } from "../runtime/facade.ts"
import {
  checkFacadeTrigger,
  facadeHtml,
  facadeModel,
  facadeTree,
  googleAnalyticsPageView,
  googleTagManagerPageView,
  triggerOption,
  type FacadeSource,
  type FacadeTriggerName,
  type CrispFacadeProps,
  type IntercomFacadeProps,
  type MapsFacadeProps,
  type VimeoFacadeProps,
  type YouTubeFacadeProps,
} from "../runtime/facades.ts"
import { prepareEntry, recordScript, scriptOf, scriptsOf } from "../runtime/registry.ts"
import { warmupHead } from "../runtime/warmup.ts"
import {
  bindCallbacks,
  createCaller,
  handleOf,
  serverHead,
  type Caller,
  type ScriptInstance,
} from "../runtime/script.ts"
import {
  elementTrigger,
  idleTrigger,
  interactionTrigger,
  wantsFacade,
  type TriggerHandle,
} from "../runtime/triggers.ts"
import type {
  ScriptTrigger,
  ScriptConsent,
  ScriptPage,
  ScriptInput,
  ScriptProps,
  ScriptStatus,
  ScriptTriggerConsentOptions,
  ScriptTriggerElementOptions,
  ScriptTriggerIdleTimeoutOptions,
  ScriptTriggerInteractionOptions,
  ScriptRegistryEntry,
  ScriptRegistryOptions,
  UseScript,
  UseScriptOptions,
  UseScripts,
} from "../types.ts"
import googleAnalytics, { type GoogleAnalyticsApi, type GoogleAnalyticsInput } from "../registry/google-analytics.ts"
import googleTagManager, {
  type GoogleTagManagerApi,
  type GoogleTagManagerInput,
} from "../registry/google-tag-manager.ts"
import plausibleAnalytics, {
  type PlausibleAnalyticsApi,
  type PlausibleAnalyticsInput,
} from "../registry/plausible-analytics.ts"
import umamiAnalytics, { type UmamiAnalyticsApi, type UmamiAnalyticsInput } from "../registry/umami-analytics.ts"
import fathomAnalytics, { type FathomAnalyticsApi, type FathomAnalyticsInput } from "../registry/fathom-analytics.ts"
import cloudflareWebAnalytics, {
  type CloudflareWebAnalyticsApi,
  type CloudflareWebAnalyticsInput,
} from "../registry/cloudflare-web-analytics.ts"
import vercelAnalytics, { type VercelAnalyticsApi, type VercelAnalyticsInput } from "../registry/vercel-analytics.ts"
import posthog, { type PosthogApi, type PosthogInput } from "../registry/posthog.ts"
import matomoAnalytics, { type MatomoAnalyticsApi, type MatomoAnalyticsInput } from "../registry/matomo-analytics.ts"
import clarity, { type ClarityApi, type ClarityInput } from "../registry/clarity.ts"
import hotjar, { type HotjarApi, type HotjarInput } from "../registry/hotjar.ts"
import metaPixel, { type MetaPixelApi, type MetaPixelInput } from "../registry/meta-pixel.ts"
import stripe, { type StripeApi, type StripeInput } from "../registry/stripe.ts"
import intercom, { type IntercomApi, type IntercomInput } from "../registry/intercom.ts"
import crisp, { type CrispApi, type CrispInput } from "../registry/crisp.ts"
import youtubePlayer, { type YoutubePlayerApi, type YoutubePlayerInput } from "../registry/youtube-player.ts"
import vimeoPlayer, { type VimeoPlayerApi, type VimeoPlayerInput } from "../registry/vimeo-player.ts"
import googleMaps, { type GoogleMapsApi, type GoogleMapsInput } from "../registry/google-maps.ts"
import googleRecaptcha, { type GoogleRecaptchaApi, type GoogleRecaptchaInput } from "../registry/google-recaptcha.ts"
import ahrefsAnalytics, { type AhrefsAnalyticsApi, type AhrefsAnalyticsInput } from "../registry/ahrefs-analytics.ts"
import bingUet, { type BingUetApi, type BingUetInput } from "../registry/bing-uet.ts"
import blueskyEmbed, { type BlueskyEmbedApi, type BlueskyEmbedInput } from "../registry/bluesky-embed.ts"
import calendly, { type CalendlyApi, type CalendlyInput } from "../registry/calendly.ts"
import databuddy, { type DatabuddyApi, type DatabuddyInput } from "../registry/databuddy.ts"
import googleAdsense, { type GoogleAdsenseApi, type GoogleAdsenseInput } from "../registry/google-adsense.ts"
import googleSignIn, { type GoogleSignInApi, type GoogleSignInInput } from "../registry/google-sign-in.ts"
import instagramEmbed, { type InstagramEmbedApi, type InstagramEmbedInput } from "../registry/instagram-embed.ts"
import leaflet, { type LeafletApi, type LeafletInput } from "../registry/leaflet.ts"
import lemonSqueezy, { type LemonSqueezyApi, type LemonSqueezyInput } from "../registry/lemon-squeezy.ts"
import linkedinInsight, { type LinkedinInsightApi, type LinkedinInsightInput } from "../registry/linkedin-insight.ts"
import maplibre, { type MaplibreApi, type MaplibreInput } from "../registry/maplibre.ts"
import mixpanel, { type MixpanelApi, type MixpanelInput } from "../registry/mixpanel.ts"
import npm, { type NpmApi, type NpmInput } from "../registry/npm.ts"
import paypal, { type PaypalApi, type PaypalInput } from "../registry/paypal.ts"
import redditPixel, { type RedditPixelApi, type RedditPixelInput } from "../registry/reddit-pixel.ts"
import rybbit, { type RybbitApi, type RybbitInput } from "../registry/rybbit.ts"
import segment, { type SegmentApi, type SegmentInput } from "../registry/segment.ts"
import snapchatPixel, { type SnapchatPixelApi, type SnapchatPixelInput } from "../registry/snapchat-pixel.ts"
import speedcurve, { type SpeedcurveApi, type SpeedcurveInput } from "../registry/speedcurve.ts"
import tiktokPixel, { type TiktokPixelApi, type TiktokPixelInput } from "../registry/tiktok-pixel.ts"
import tawk, { type TawkApi, type TawkInput } from "../registry/tawk.ts"
import usercentrics, { type UsercentricsApi, type UsercentricsInput } from "../registry/usercentrics.ts"
import xEmbed, { type XEmbedApi, type XEmbedInput } from "../registry/x-embed.ts"
import xPixel, { type XPixelApi, type XPixelInput } from "../registry/x-pixel.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6315 } from "hamur/diagnostics/scripts/HAMUR_E6315"

export type { ScriptProps }

/** html's status: read it, or be told when it changes (a page script repaints from it). */
export interface HtmlScriptStatus {
  get(): ScriptStatus
  subscribe(callback: (status: ScriptStatus) => void): () => void
}

/**
 * The server writes the `"server"` tag and records the others for the app plugin, which starts them after hydration (an html
 * page does not run again there); in the browser a render starts the script and its callbacks last until the next navigation starts.
 */
function useCaller<T>(
  input: string | ScriptInput,
  options: UseScriptOptions<T>,
): { caller: Caller<T>; status: HtmlScriptStatus } {
  const app = useApp()
  const { instance, script, trigger, warmup } = scriptOf(app, input, options)
  const caller = createCaller(instance)
  if (typeof document === "undefined") {
    if (trigger === "server") useServerHead(serverHead(script))
    const head = warmupHead(app, script, warmup)
    if (head) useServerHead(head)
    recordScript(app, input, script, trigger)
  } else {
    instance.start(trigger)
    app.hooks.hookOnce("page:start", () => caller.dispose())
  }
  return { caller, status: statusOf(instance) }
}

const statusOf = (instance: ScriptInstance<any>): HtmlScriptStatus => ({
  get: instance.status.get,
  subscribe: instance.status.subscribe,
})

/** The `scripts.globals` and `scripts.registry` scripts by name, each as `useScript` returns it; the app plugin loads them on every page. In the browser a page's callbacks last until the next navigation starts. */
export function useScripts(): UseScripts<HtmlScriptStatus> {
  const app = useApp()
  const scripts: Record<string, UseScript<unknown, HtmlScriptStatus>> = {}
  for (const [name, instance] of Object.entries(scriptsOf(app))) {
    const caller = createCaller(instance)
    if (typeof document !== "undefined") app.hooks.hookOnce("page:start", () => caller.dispose())
    scripts[name] = handleOf(caller, statusOf(instance))
  }
  return scripts as UseScripts<HtmlScriptStatus>
}

/** One script per `key ?? src` for the session; `status` is `{ get(), subscribe() }`. */
export function useScript<T = unknown>(
  input: string | ScriptInput,
  options: UseScriptOptions<T> = {},
): UseScript<T, HtmlScriptStatus> {
  const { caller, status } = useCaller(input, options)
  return {
    status,
    proxy: caller.proxy,
    load: caller.load,
    remove: caller.remove,
    reload: caller.reload,
    warmup: caller.warmup,
    onLoaded: caller.onLoaded,
    onError: caller.onError,
    dispose: caller.dispose,
  }
}

/** `useScript` as markup: `""` (a `"server"` tag goes in the head); in a browser render `onLoad`, `onReady` and `onError` run after the page is painted. */
export function Script<T = unknown>({ trigger, onLoad, onReady, onError, ...input }: ScriptProps<T>): string {
  const { caller } = useCaller<T>(input, { trigger })
  if (typeof document !== "undefined" && (onLoad || onReady || onError))
    queueMicrotask(() => bindCallbacks(caller, { onLoad, onReady, onError }))
  return ""
}

/** On the server the promise never settles; its description is kept for `useScript`, which records it for the browser. In the browser it is armed once the page is in the document, and stopped when the next navigation starts. */
function useHandle(make: () => TriggerHandle): Promise<void> {
  const app = useApp()
  const handle = make()
  if (typeof document !== "undefined") {
    app.hooks.hookOnce("page:rendered", () => {
      const stop = handle.arm()
      app.hooks.hookOnce("page:start", stop)
    })
  }
  return handle.promise
}

const find =
  (value: Element | string): (() => Element | null) =>
  () =>
    typeof value === "string" ? document.querySelector(value) : value

/** A promise for `trigger` that resolves after `requestIdleCallback`, or `timeout` ms (default 3000); on the server it never settles. */
export function useScriptTriggerIdleTimeout(options: ScriptTriggerIdleTimeoutOptions = {}): Promise<void> {
  return useHandle(() => idleTrigger(options))
}

/** Resolves on the first of `events` on `target` (default `window`; a selector is looked up once the page is in the document). */
export function useScriptTriggerInteraction({
  events,
  target,
}: ScriptTriggerInteractionOptions<EventTarget | string> = {}): Promise<void> {
  return useHandle(() =>
    interactionTrigger(
      events,
      target === undefined ? undefined : typeof target === "string" ? find(target) : () => target,
      typeof target === "string" ? target : undefined,
    ),
  )
}

/** Resolves when `el` (an element, or a selector looked up once the page is in the document) is visible, on `"mouseover"` or on the listed events; a facade's click from before hydration counts. */
export function useScriptTriggerElement({ trigger, el }: ScriptTriggerElementOptions<Element | string>): Promise<void> {
  if (wantsFacade(trigger)) useServerHead(facadeHead())
  return useHandle(() => elementTrigger(trigger, find(el), typeof el === "string" ? el : undefined))
}

/** The app's one consent object, a trigger resolved by `accept()`; `consent` is the stored choice, `{ get, subscribe }` (followed until the next navigation starts) or a promise. On the server nothing is granted, and a script it gates is recorded for the browser. */
export function useScriptTriggerConsent({
  consent,
  postConsentTrigger,
}: ScriptTriggerConsentOptions<{
  get(): boolean
  subscribe(callback: (value: boolean) => void): () => void
}> = {}): ScriptConsent {
  const app = useApp()
  const object = consentOf(app, postConsentTrigger)
  if (typeof document === "undefined" || consent === undefined) return object
  if (!("subscribe" in consent)) {
    readConsent(object, consent)
    return object
  }
  const follow = followConsent(object)
  follow(consent.get())
  app.hooks.hookOnce("page:start", consent.subscribe(follow))
  return object
}

/** Runs `callback({ title, path })` after each client navigation, once the new head is applied; never on the first load. An html page has no unmount: it ends when the next navigation starts. A no-op on the server. */
export function useScriptEventPage(callback: (page: ScriptPage) => void): void {
  if (typeof document === "undefined") return
  const app = useApp()
  const stop = onPageRendered(app, callback)
  app.hooks.hookOnce("page:start", stop)
}

function useRegistryScript<I, T>(
  entry: ScriptRegistryEntry<I, T>,
  input: I,
  options?: ScriptRegistryOptions<T>,
): UseScript<T, HtmlScriptStatus> {
  const prepared = prepareEntry(useApp(), entry, input, options)
  return useScript(prepared.input, prepared.options)
}

/** The `googleAnalytics` registry script. */
export function useScriptGoogleAnalytics(
  input: GoogleAnalyticsInput,
  options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
): UseScript<GoogleAnalyticsApi, HtmlScriptStatus> {
  return useRegistryScript(googleAnalytics, input, options)
}

/** The `googleTagManager` registry script. */
export function useScriptGoogleTagManager(
  input: GoogleTagManagerInput,
  options?: ScriptRegistryOptions<GoogleTagManagerApi>,
): UseScript<GoogleTagManagerApi, HtmlScriptStatus> {
  return useRegistryScript(googleTagManager, input, options)
}

/** The `plausibleAnalytics` registry script. */
export function useScriptPlausibleAnalytics(
  input: PlausibleAnalyticsInput,
  options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
): UseScript<PlausibleAnalyticsApi, HtmlScriptStatus> {
  return useRegistryScript(plausibleAnalytics, input, options)
}

/** The `umamiAnalytics` registry script. */
export function useScriptUmamiAnalytics(
  input: UmamiAnalyticsInput,
  options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
): UseScript<UmamiAnalyticsApi, HtmlScriptStatus> {
  return useRegistryScript(umamiAnalytics, input, options)
}

/** The `fathomAnalytics` registry script. */
export function useScriptFathomAnalytics(
  input: FathomAnalyticsInput,
  options?: ScriptRegistryOptions<FathomAnalyticsApi>,
): UseScript<FathomAnalyticsApi, HtmlScriptStatus> {
  return useRegistryScript(fathomAnalytics, input, options)
}

/** The `cloudflareWebAnalytics` registry script. */
export function useScriptCloudflareWebAnalytics(
  input: CloudflareWebAnalyticsInput,
  options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
): UseScript<CloudflareWebAnalyticsApi, HtmlScriptStatus> {
  return useRegistryScript(cloudflareWebAnalytics, input, options)
}

/** The `vercelAnalytics` registry script. */
export function useScriptVercelAnalytics(
  input?: VercelAnalyticsInput,
  options?: ScriptRegistryOptions<VercelAnalyticsApi>,
): UseScript<VercelAnalyticsApi, HtmlScriptStatus> {
  return useRegistryScript(vercelAnalytics, input ?? {}, options)
}

/** The `posthog` registry script. */
export function useScriptPosthog(
  input: PosthogInput,
  options?: ScriptRegistryOptions<PosthogApi>,
): UseScript<PosthogApi, HtmlScriptStatus> {
  return useRegistryScript(posthog, input, options)
}

/** The `matomoAnalytics` registry script. */
export function useScriptMatomoAnalytics(
  input: MatomoAnalyticsInput,
  options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
): UseScript<MatomoAnalyticsApi, HtmlScriptStatus> {
  return useRegistryScript(matomoAnalytics, input, options)
}

/** The `clarity` registry script. */
export function useScriptClarity(
  input: ClarityInput,
  options?: ScriptRegistryOptions<ClarityApi>,
): UseScript<ClarityApi, HtmlScriptStatus> {
  return useRegistryScript(clarity, input, options)
}

/** The `hotjar` registry script. */
export function useScriptHotjar(
  input: HotjarInput,
  options?: ScriptRegistryOptions<HotjarApi>,
): UseScript<HotjarApi, HtmlScriptStatus> {
  return useRegistryScript(hotjar, input, options)
}

/** The `metaPixel` registry script. */
export function useScriptMetaPixel(
  input: MetaPixelInput,
  options?: ScriptRegistryOptions<MetaPixelApi>,
): UseScript<MetaPixelApi, HtmlScriptStatus> {
  return useRegistryScript(metaPixel, input, options)
}

/** The `stripe` registry script. */
export function useScriptStripe(
  input?: StripeInput,
  options?: ScriptRegistryOptions<StripeApi>,
): UseScript<StripeApi, HtmlScriptStatus> {
  return useRegistryScript(stripe, input ?? {}, options)
}

/** The `intercom` registry script. */
export function useScriptIntercom(
  input: IntercomInput,
  options?: ScriptRegistryOptions<IntercomApi>,
): UseScript<IntercomApi, HtmlScriptStatus> {
  return useRegistryScript(intercom, input, options)
}

/** The `crisp` registry script. */
export function useScriptCrisp(
  input: CrispInput,
  options?: ScriptRegistryOptions<CrispApi>,
): UseScript<CrispApi, HtmlScriptStatus> {
  return useRegistryScript(crisp, input, options)
}

/** The `youtubePlayer` registry script. */
export function useScriptYoutubePlayer(
  input?: YoutubePlayerInput,
  options?: ScriptRegistryOptions<YoutubePlayerApi>,
): UseScript<YoutubePlayerApi, HtmlScriptStatus> {
  return useRegistryScript(youtubePlayer, input ?? {}, options)
}

/** The `vimeoPlayer` registry script. */
export function useScriptVimeoPlayer(
  input?: VimeoPlayerInput,
  options?: ScriptRegistryOptions<VimeoPlayerApi>,
): UseScript<VimeoPlayerApi, HtmlScriptStatus> {
  return useRegistryScript(vimeoPlayer, input ?? {}, options)
}

/** The `googleMaps` registry script. */
export function useScriptGoogleMaps(
  input: GoogleMapsInput,
  options?: ScriptRegistryOptions<GoogleMapsApi>,
): UseScript<GoogleMapsApi, HtmlScriptStatus> {
  return useRegistryScript(googleMaps, input, options)
}

/** The `googleRecaptcha` registry script. */
export function useScriptGoogleRecaptcha(
  input: GoogleRecaptchaInput,
  options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
): UseScript<GoogleRecaptchaApi, HtmlScriptStatus> {
  return useRegistryScript(googleRecaptcha, input, options)
}

/** The `ahrefsAnalytics` registry script. */
export function useScriptAhrefsAnalytics(
  input: AhrefsAnalyticsInput,
  options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
): UseScript<AhrefsAnalyticsApi, HtmlScriptStatus> {
  return useRegistryScript(ahrefsAnalytics, input, options)
}

/** The `bingUet` registry script. */
export function useScriptBingUet(
  input: BingUetInput,
  options?: ScriptRegistryOptions<BingUetApi>,
): UseScript<BingUetApi, HtmlScriptStatus> {
  return useRegistryScript(bingUet, input, options)
}

/** The `blueskyEmbed` registry script. */
export function useScriptBlueskyEmbed(
  input?: BlueskyEmbedInput,
  options?: ScriptRegistryOptions<BlueskyEmbedApi>,
): UseScript<BlueskyEmbedApi, HtmlScriptStatus> {
  return useRegistryScript(blueskyEmbed, input ?? {}, options)
}

/** The `calendly` registry script. */
export function useScriptCalendly(
  input?: CalendlyInput,
  options?: ScriptRegistryOptions<CalendlyApi>,
): UseScript<CalendlyApi, HtmlScriptStatus> {
  return useRegistryScript(calendly, input ?? {}, options)
}

/** The `databuddy` registry script. */
export function useScriptDatabuddy(
  input: DatabuddyInput,
  options?: ScriptRegistryOptions<DatabuddyApi>,
): UseScript<DatabuddyApi, HtmlScriptStatus> {
  return useRegistryScript(databuddy, input, options)
}

/** The `googleAdsense` registry script. */
export function useScriptGoogleAdsense(
  input: GoogleAdsenseInput,
  options?: ScriptRegistryOptions<GoogleAdsenseApi>,
): UseScript<GoogleAdsenseApi, HtmlScriptStatus> {
  return useRegistryScript(googleAdsense, input, options)
}

/** The `googleSignIn` registry script. */
export function useScriptGoogleSignIn(
  input: GoogleSignInInput,
  options?: ScriptRegistryOptions<GoogleSignInApi>,
): UseScript<GoogleSignInApi, HtmlScriptStatus> {
  return useRegistryScript(googleSignIn, input, options)
}

/** The `instagramEmbed` registry script. */
export function useScriptInstagramEmbed(
  input?: InstagramEmbedInput,
  options?: ScriptRegistryOptions<InstagramEmbedApi>,
): UseScript<InstagramEmbedApi, HtmlScriptStatus> {
  return useRegistryScript(instagramEmbed, input ?? {}, options)
}

/** The `leaflet` registry script. */
export function useScriptLeaflet(
  input?: LeafletInput,
  options?: ScriptRegistryOptions<LeafletApi>,
): UseScript<LeafletApi, HtmlScriptStatus> {
  return useRegistryScript(leaflet, input ?? {}, options)
}

/** The `lemonSqueezy` registry script. */
export function useScriptLemonSqueezy(
  input?: LemonSqueezyInput,
  options?: ScriptRegistryOptions<LemonSqueezyApi>,
): UseScript<LemonSqueezyApi, HtmlScriptStatus> {
  return useRegistryScript(lemonSqueezy, input ?? {}, options)
}

/** The `linkedinInsight` registry script. */
export function useScriptLinkedinInsight(
  input: LinkedinInsightInput,
  options?: ScriptRegistryOptions<LinkedinInsightApi>,
): UseScript<LinkedinInsightApi, HtmlScriptStatus> {
  return useRegistryScript(linkedinInsight, input, options)
}

/** The `maplibre` registry script. */
export function useScriptMaplibre(
  input?: MaplibreInput,
  options?: ScriptRegistryOptions<MaplibreApi>,
): UseScript<MaplibreApi, HtmlScriptStatus> {
  return useRegistryScript(maplibre, input ?? {}, options)
}

/** The `mixpanel` registry script. */
export function useScriptMixpanel(
  input: MixpanelInput,
  options?: ScriptRegistryOptions<MixpanelApi>,
): UseScript<MixpanelApi, HtmlScriptStatus> {
  return useRegistryScript(mixpanel, input, options)
}

/** The `npm` registry script. */
export function useScriptNpm(
  input: NpmInput,
  options?: ScriptRegistryOptions<NpmApi>,
): UseScript<NpmApi, HtmlScriptStatus> {
  return useRegistryScript(npm, input, options)
}

/** The `paypal` registry script. */
export function useScriptPaypal(
  input: PaypalInput,
  options?: ScriptRegistryOptions<PaypalApi>,
): UseScript<PaypalApi, HtmlScriptStatus> {
  return useRegistryScript(paypal, input, options)
}

/** The `redditPixel` registry script. */
export function useScriptRedditPixel(
  input: RedditPixelInput,
  options?: ScriptRegistryOptions<RedditPixelApi>,
): UseScript<RedditPixelApi, HtmlScriptStatus> {
  return useRegistryScript(redditPixel, input, options)
}

/** The `rybbit` registry script. */
export function useScriptRybbit(
  input: RybbitInput,
  options?: ScriptRegistryOptions<RybbitApi>,
): UseScript<RybbitApi, HtmlScriptStatus> {
  return useRegistryScript(rybbit, input, options)
}

/** The `segment` registry script. */
export function useScriptSegment(
  input: SegmentInput,
  options?: ScriptRegistryOptions<SegmentApi>,
): UseScript<SegmentApi, HtmlScriptStatus> {
  return useRegistryScript(segment, input, options)
}

/** The `snapchatPixel` registry script. */
export function useScriptSnapchatPixel(
  input: SnapchatPixelInput,
  options?: ScriptRegistryOptions<SnapchatPixelApi>,
): UseScript<SnapchatPixelApi, HtmlScriptStatus> {
  return useRegistryScript(snapchatPixel, input, options)
}

/** The `speedcurve` registry script. */
export function useScriptSpeedcurve(
  input: SpeedcurveInput,
  options?: ScriptRegistryOptions<SpeedcurveApi>,
): UseScript<SpeedcurveApi, HtmlScriptStatus> {
  return useRegistryScript(speedcurve, input, options)
}

/** The `tiktokPixel` registry script. */
export function useScriptTiktokPixel(
  input: TiktokPixelInput,
  options?: ScriptRegistryOptions<TiktokPixelApi>,
): UseScript<TiktokPixelApi, HtmlScriptStatus> {
  return useRegistryScript(tiktokPixel, input, options)
}

/** The `tawk` registry script. */
export function useScriptTawk(
  input: TawkInput,
  options?: ScriptRegistryOptions<TawkApi>,
): UseScript<TawkApi, HtmlScriptStatus> {
  return useRegistryScript(tawk, input, options)
}

/** The `usercentrics` registry script. */
export function useScriptUsercentrics(
  input: UsercentricsInput,
  options?: ScriptRegistryOptions<UsercentricsApi>,
): UseScript<UsercentricsApi, HtmlScriptStatus> {
  return useRegistryScript(usercentrics, input, options)
}

/** The `xEmbed` registry script. */
export function useScriptXEmbed(
  input?: XEmbedInput,
  options?: ScriptRegistryOptions<XEmbedApi>,
): UseScript<XEmbedApi, HtmlScriptStatus> {
  return useRegistryScript(xEmbed, input ?? {}, options)
}

/** The `xPixel` registry script. */
export function useScriptXPixel(
  input: XPixelInput,
  options?: ScriptRegistryOptions<XPixelApi>,
): UseScript<XPixelApi, HtmlScriptStatus> {
  return useRegistryScript(xPixel, input, options)
}

export interface FacadeProps {
  /** `"click"` (default), `"visible"` or `"mouseover"`; a page that is rendered once on the server has no `Promise` to hand over. */
  trigger?: FacadeTriggerName
  /** Markup that replaces the default thumbnail. */
  placeholder?: string
  /** Markup shown while the script loads, and when it fails. */
  loading?: string
  error?: string
}

/** The markup carries its own description (`data-hamur-facade-source`), so the client enhancer (`html-facades.ts`) binds it whether the server or the browser rendered the page. */
function facade(name: string, source: FacadeSource, { trigger, placeholder, loading, error }: FacadeProps): string {
  const checked = checkFacadeTrigger(name, trigger)
  if (typeof checked !== "string")
    throw new DiagnosticError(HAMUR_E6315, {
      component: name,
      allowed: '"click", "visible" or "mouseover" in html',
      shown: "a Promise",
    })
  const model = facadeModel(source)
  if (checked !== "visible") useServerHead(facadeHead())
  const given = { placeholder: placeholder !== undefined, loading: loading !== undefined, error: error !== undefined }
  return facadeHtml(facadeTree(model, "idle", given, { html: { source, trigger: checked } }), {
    placeholder,
    loading,
    error,
  })
}

/** The thumbnail and a play button as markup; the IFrame API loads on `trigger`, and the player replaces the thumbnail in the same box. */
export function YouTubePlayer(props: YouTubeFacadeProps & FacadeProps): string {
  const { trigger, placeholder, loading, error, ...rest } = props
  return facade("YouTubePlayer", { kind: "youtube", props: rest }, { trigger, placeholder, loading, error })
}

/** A play button over `placeholder`; Vimeo's player script loads on `trigger`. */
export function VimeoPlayer(props: VimeoFacadeProps & FacadeProps): string {
  const { trigger, placeholder, loading, error, ...rest } = props
  return facade("VimeoPlayer", { kind: "vimeo", props: rest }, { trigger, placeholder, loading, error })
}

/** A static map image; the Maps script and the interactive map load on `trigger`. */
export function GoogleMaps(props: MapsFacadeProps & FacadeProps): string {
  const { trigger, placeholder, loading, error, ...rest } = props
  return facade("GoogleMaps", { kind: "maps", props: rest }, { trigger, placeholder, loading, error })
}

/** A chat bubble, fixed bottom right, as markup; the Intercom widget loads on `trigger` and opens, and the bubble goes. */
export function IntercomFacade(props: IntercomFacadeProps & FacadeProps): string {
  const { trigger, placeholder, loading, error, ...rest } = props
  return facade("IntercomFacade", { kind: "intercom", props: rest }, { trigger, placeholder, loading, error })
}

/** A chat bubble, fixed bottom right, as markup; the Crisp chatbox loads on `trigger` and opens, and the bubble goes. */
export function CrispFacade(props: CrispFacadeProps & FacadeProps): string {
  const { trigger, placeholder, loading, error, ...rest } = props
  return facade("CrispFacade", { kind: "crisp", props: rest }, { trigger, placeholder, loading, error })
}

export interface GoogleAnalyticsProps {
  /** The GA4 measurement id. */
  id: string
  trigger?: ScriptTrigger
}

/** GA4 by `trigger` (default `"client"`), and one `page_view` event after each client navigation a page that uses it renders in the browser; renders `""`. */
export function GoogleAnalytics({ id, trigger }: GoogleAnalyticsProps): string {
  useScriptGoogleAnalytics({ id }, triggerOption(trigger))
  useScriptEventPage(googleAnalyticsPageView)
  return ""
}

export interface GoogleTagManagerProps {
  /** The container id, `GTM-XXXXXXX`. */
  id: string
  trigger?: ScriptTrigger
}

/** A GTM container by `trigger` (default `"client"`), and a `page_view` dataLayer event after each client navigation a page that uses it renders in the browser; renders `""`. */
export function GoogleTagManager({ id, trigger }: GoogleTagManagerProps): string {
  useScriptGoogleTagManager({ id }, triggerOption(trigger))
  useScriptEventPage(googleTagManagerPageView)
  return ""
}
