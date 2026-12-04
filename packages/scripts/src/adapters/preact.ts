import { h, type ComponentChildren, type RefObject } from "preact"
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { useApp, useServerHead } from "@hamur/adapter-preact"
import { consentOf, followConsent, readConsent } from "../runtime/consent.ts"
import { onPageRendered } from "../runtime/page-event.ts"
import { facadeHead } from "../runtime/facade.ts"
import {
  checkFacadeTrigger,
  facadeEvents,
  facadeModel,
  facadeTree,
  googleAnalyticsPageView,
  googleTagManagerPageView,
  triggerOption,
  wantsAutoplay,
  type FacadeChild,
  type FacadeSlotName,
  type FacadeSource,
  type FacadeState,
  type FacadeTriggerName,
  type CrispFacadeProps,
  type IntercomFacadeProps,
  type MapsFacadeProps,
  type VimeoFacadeProps,
  type YouTubeFacadeProps,
} from "../runtime/facades.ts"
import { prepareEntry, scriptOf, scriptsOf } from "../runtime/registry.ts"
import { warmupHead } from "../runtime/warmup.ts"
import {
  bindCallbacks,
  createCaller,
  handleOf,
  serverHead,
  type Caller,
  type ScriptInstance,
} from "../runtime/script.ts"
import { elementTrigger, idleTrigger, interactionTrigger, wantsFacade } from "../runtime/triggers.ts"
import type {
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
  ScriptTrigger,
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

export type { ScriptProps }

function useCaller<T>(
  input: string | ScriptInput,
  options: UseScriptOptions<T>,
): { caller: Caller<T>; status: ScriptStatus } {
  const app = useApp()
  const { instance, script, trigger, warmup } = scriptOf(app, input, options)
  if (trigger === "server") useServerHead(serverHead(script))
  const head = warmupHead(app, script, warmup)
  if (head) useServerHead(head)
  return useView(instance, trigger)
}

function useView<T>(instance: ScriptInstance<T>, trigger?: ScriptTrigger): { caller: Caller<T>; status: ScriptStatus } {
  const caller = useMemo(() => createCaller(instance), [instance])
  const [status, setStatus] = useState(instance.status.get())
  useEffect(() => {
    setStatus(instance.status.get())
    return instance.status.subscribe(setStatus)
  }, [instance])
  useEffect(() => {
    if (trigger !== undefined) instance.start(trigger)
  }, [instance, trigger])
  useEffect(() => () => caller.dispose(), [caller])
  return { caller, status }
}

/** The `scripts.globals` and `scripts.registry` scripts by name, each as `useScript` returns it; the app plugin loads them on every page. */
export function useScripts(): UseScripts<ScriptStatus> {
  const scripts: Record<string, UseScript<unknown, ScriptStatus>> = {}
  for (const [name, instance] of Object.entries(scriptsOf(useApp()))) {
    const { caller, status } = useView(instance)
    scripts[name] = handleOf(caller, status)
  }
  return scripts as UseScripts<ScriptStatus>
}

/** One script per `key ?? src` for the session; `status` re-renders the component, and its callbacks end when it unmounts. */
export function useScript<T = unknown>(
  input: string | ScriptInput,
  options: UseScriptOptions<T> = {},
): UseScript<T, ScriptStatus> {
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

/** `useScript` with `onLoad`, `onReady` (every mount) and `onError` tied to the component; renders nothing. */
export function Script<T = unknown>({ trigger, onLoad, onReady, onError, ...input }: ScriptProps<T>): null {
  const { caller } = useCaller<T>(input, { trigger })
  const callbacks = useRef({ onLoad, onReady, onError })
  callbacks.current = { onLoad, onReady, onError }
  useEffect(
    () =>
      bindCallbacks(caller, {
        onLoad: (value) => callbacks.current.onLoad?.(value),
        onReady: (value) => callbacks.current.onReady?.(value),
        onError: (error) => callbacks.current.onError?.(error),
      }),
    [caller],
  )
  return null
}

/** A promise for `trigger` that resolves after `requestIdleCallback`, or `timeout` ms (default 3000); on the server it never settles. */
export function useScriptTriggerIdleTimeout(options: ScriptTriggerIdleTimeoutOptions = {}): Promise<void> {
  const handle = useMemo(() => idleTrigger(options), [options.timeout])
  useEffect(() => handle.arm(), [handle])
  return handle.promise
}

/** Resolves on the first of `events` on `target` (default `window`); the passive listeners go when one fires or the component unmounts. */
export function useScriptTriggerInteraction(options: ScriptTriggerInteractionOptions = {}): Promise<void> {
  const target = useRef(options.target)
  target.current = options.target
  const handle = useMemo(
    () => interactionTrigger(options.events, () => target.current ?? window),
    [options.events?.join(",")],
  )
  useEffect(() => handle.arm(), [handle])
  return handle.promise
}

/** Resolves when `el` is visible, on `"mouseover"` or on the listed events; a facade's click from before hydration counts. */
export function useScriptTriggerElement({
  trigger,
  el,
}: ScriptTriggerElementOptions<RefObject<Element | null>>): Promise<void> {
  if (wantsFacade(trigger)) useServerHead(facadeHead())
  const ref = useRef(el)
  ref.current = el
  const handle = useMemo(
    () => elementTrigger(trigger, () => ref.current.current),
    [Array.isArray(trigger) ? trigger.join(",") : trigger],
  )
  useEffect(() => handle.arm(), [handle])
  return handle.promise
}

/** The app's one consent object, a trigger resolved by `accept()`; `consent` is the stored choice, a boolean or a promise. On the server nothing is granted. */
export function useScriptTriggerConsent({
  consent,
  postConsentTrigger,
}: ScriptTriggerConsentOptions<boolean> = {}): ScriptConsent {
  const object = consentOf(useApp(), postConsentTrigger)
  const follow = useMemo(() => followConsent(object), [object])
  const read = useRef(false)
  useEffect(() => {
    if (typeof consent === "boolean") follow(consent)
    else if (consent && !read.current) {
      read.current = true
      readConsent(object, consent)
    }
  }, [object, follow, consent])
  return object
}

/** Runs `callback({ title, path })` after each client navigation, once the new head is applied; never on the first load, and it ends when the component unmounts. A no-op on the server. */
export function useScriptEventPage(callback: (page: ScriptPage) => void): void {
  const app = useApp()
  const latest = useRef(callback)
  latest.current = callback
  useEffect(() => onPageRendered(app, (page) => latest.current(page)), [app])
}

function useRegistryScript<I, T>(
  entry: ScriptRegistryEntry<I, T>,
  input: I,
  options?: ScriptRegistryOptions<T>,
): UseScript<T, ScriptStatus> {
  const prepared = prepareEntry(useApp(), entry, input, options)
  return useScript(prepared.input, prepared.options)
}

/** The `googleAnalytics` registry script. */
export function useScriptGoogleAnalytics(
  input: GoogleAnalyticsInput,
  options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
): UseScript<GoogleAnalyticsApi, ScriptStatus> {
  return useRegistryScript(googleAnalytics, input, options)
}

/** The `googleTagManager` registry script. */
export function useScriptGoogleTagManager(
  input: GoogleTagManagerInput,
  options?: ScriptRegistryOptions<GoogleTagManagerApi>,
): UseScript<GoogleTagManagerApi, ScriptStatus> {
  return useRegistryScript(googleTagManager, input, options)
}

/** The `plausibleAnalytics` registry script. */
export function useScriptPlausibleAnalytics(
  input: PlausibleAnalyticsInput,
  options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
): UseScript<PlausibleAnalyticsApi, ScriptStatus> {
  return useRegistryScript(plausibleAnalytics, input, options)
}

/** The `umamiAnalytics` registry script. */
export function useScriptUmamiAnalytics(
  input: UmamiAnalyticsInput,
  options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
): UseScript<UmamiAnalyticsApi, ScriptStatus> {
  return useRegistryScript(umamiAnalytics, input, options)
}

/** The `fathomAnalytics` registry script. */
export function useScriptFathomAnalytics(
  input: FathomAnalyticsInput,
  options?: ScriptRegistryOptions<FathomAnalyticsApi>,
): UseScript<FathomAnalyticsApi, ScriptStatus> {
  return useRegistryScript(fathomAnalytics, input, options)
}

/** The `cloudflareWebAnalytics` registry script. */
export function useScriptCloudflareWebAnalytics(
  input: CloudflareWebAnalyticsInput,
  options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
): UseScript<CloudflareWebAnalyticsApi, ScriptStatus> {
  return useRegistryScript(cloudflareWebAnalytics, input, options)
}

/** The `vercelAnalytics` registry script. */
export function useScriptVercelAnalytics(
  input?: VercelAnalyticsInput,
  options?: ScriptRegistryOptions<VercelAnalyticsApi>,
): UseScript<VercelAnalyticsApi, ScriptStatus> {
  return useRegistryScript(vercelAnalytics, input ?? {}, options)
}

/** The `posthog` registry script. */
export function useScriptPosthog(
  input: PosthogInput,
  options?: ScriptRegistryOptions<PosthogApi>,
): UseScript<PosthogApi, ScriptStatus> {
  return useRegistryScript(posthog, input, options)
}

/** The `matomoAnalytics` registry script. */
export function useScriptMatomoAnalytics(
  input: MatomoAnalyticsInput,
  options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
): UseScript<MatomoAnalyticsApi, ScriptStatus> {
  return useRegistryScript(matomoAnalytics, input, options)
}

/** The `clarity` registry script. */
export function useScriptClarity(
  input: ClarityInput,
  options?: ScriptRegistryOptions<ClarityApi>,
): UseScript<ClarityApi, ScriptStatus> {
  return useRegistryScript(clarity, input, options)
}

/** The `hotjar` registry script. */
export function useScriptHotjar(
  input: HotjarInput,
  options?: ScriptRegistryOptions<HotjarApi>,
): UseScript<HotjarApi, ScriptStatus> {
  return useRegistryScript(hotjar, input, options)
}

/** The `metaPixel` registry script. */
export function useScriptMetaPixel(
  input: MetaPixelInput,
  options?: ScriptRegistryOptions<MetaPixelApi>,
): UseScript<MetaPixelApi, ScriptStatus> {
  return useRegistryScript(metaPixel, input, options)
}

/** The `stripe` registry script. */
export function useScriptStripe(
  input?: StripeInput,
  options?: ScriptRegistryOptions<StripeApi>,
): UseScript<StripeApi, ScriptStatus> {
  return useRegistryScript(stripe, input ?? {}, options)
}

/** The `intercom` registry script. */
export function useScriptIntercom(
  input: IntercomInput,
  options?: ScriptRegistryOptions<IntercomApi>,
): UseScript<IntercomApi, ScriptStatus> {
  return useRegistryScript(intercom, input, options)
}

/** The `crisp` registry script. */
export function useScriptCrisp(
  input: CrispInput,
  options?: ScriptRegistryOptions<CrispApi>,
): UseScript<CrispApi, ScriptStatus> {
  return useRegistryScript(crisp, input, options)
}

/** The `youtubePlayer` registry script. */
export function useScriptYoutubePlayer(
  input?: YoutubePlayerInput,
  options?: ScriptRegistryOptions<YoutubePlayerApi>,
): UseScript<YoutubePlayerApi, ScriptStatus> {
  return useRegistryScript(youtubePlayer, input ?? {}, options)
}

/** The `vimeoPlayer` registry script. */
export function useScriptVimeoPlayer(
  input?: VimeoPlayerInput,
  options?: ScriptRegistryOptions<VimeoPlayerApi>,
): UseScript<VimeoPlayerApi, ScriptStatus> {
  return useRegistryScript(vimeoPlayer, input ?? {}, options)
}

/** The `googleMaps` registry script. */
export function useScriptGoogleMaps(
  input: GoogleMapsInput,
  options?: ScriptRegistryOptions<GoogleMapsApi>,
): UseScript<GoogleMapsApi, ScriptStatus> {
  return useRegistryScript(googleMaps, input, options)
}

/** The `googleRecaptcha` registry script. */
export function useScriptGoogleRecaptcha(
  input: GoogleRecaptchaInput,
  options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
): UseScript<GoogleRecaptchaApi, ScriptStatus> {
  return useRegistryScript(googleRecaptcha, input, options)
}

/** The `ahrefsAnalytics` registry script. */
export function useScriptAhrefsAnalytics(
  input: AhrefsAnalyticsInput,
  options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
): UseScript<AhrefsAnalyticsApi, ScriptStatus> {
  return useRegistryScript(ahrefsAnalytics, input, options)
}

/** The `bingUet` registry script. */
export function useScriptBingUet(
  input: BingUetInput,
  options?: ScriptRegistryOptions<BingUetApi>,
): UseScript<BingUetApi, ScriptStatus> {
  return useRegistryScript(bingUet, input, options)
}

/** The `blueskyEmbed` registry script. */
export function useScriptBlueskyEmbed(
  input?: BlueskyEmbedInput,
  options?: ScriptRegistryOptions<BlueskyEmbedApi>,
): UseScript<BlueskyEmbedApi, ScriptStatus> {
  return useRegistryScript(blueskyEmbed, input ?? {}, options)
}

/** The `calendly` registry script. */
export function useScriptCalendly(
  input?: CalendlyInput,
  options?: ScriptRegistryOptions<CalendlyApi>,
): UseScript<CalendlyApi, ScriptStatus> {
  return useRegistryScript(calendly, input ?? {}, options)
}

/** The `databuddy` registry script. */
export function useScriptDatabuddy(
  input: DatabuddyInput,
  options?: ScriptRegistryOptions<DatabuddyApi>,
): UseScript<DatabuddyApi, ScriptStatus> {
  return useRegistryScript(databuddy, input, options)
}

/** The `googleAdsense` registry script. */
export function useScriptGoogleAdsense(
  input: GoogleAdsenseInput,
  options?: ScriptRegistryOptions<GoogleAdsenseApi>,
): UseScript<GoogleAdsenseApi, ScriptStatus> {
  return useRegistryScript(googleAdsense, input, options)
}

/** The `googleSignIn` registry script. */
export function useScriptGoogleSignIn(
  input: GoogleSignInInput,
  options?: ScriptRegistryOptions<GoogleSignInApi>,
): UseScript<GoogleSignInApi, ScriptStatus> {
  return useRegistryScript(googleSignIn, input, options)
}

/** The `instagramEmbed` registry script. */
export function useScriptInstagramEmbed(
  input?: InstagramEmbedInput,
  options?: ScriptRegistryOptions<InstagramEmbedApi>,
): UseScript<InstagramEmbedApi, ScriptStatus> {
  return useRegistryScript(instagramEmbed, input ?? {}, options)
}

/** The `leaflet` registry script. */
export function useScriptLeaflet(
  input?: LeafletInput,
  options?: ScriptRegistryOptions<LeafletApi>,
): UseScript<LeafletApi, ScriptStatus> {
  return useRegistryScript(leaflet, input ?? {}, options)
}

/** The `lemonSqueezy` registry script. */
export function useScriptLemonSqueezy(
  input?: LemonSqueezyInput,
  options?: ScriptRegistryOptions<LemonSqueezyApi>,
): UseScript<LemonSqueezyApi, ScriptStatus> {
  return useRegistryScript(lemonSqueezy, input ?? {}, options)
}

/** The `linkedinInsight` registry script. */
export function useScriptLinkedinInsight(
  input: LinkedinInsightInput,
  options?: ScriptRegistryOptions<LinkedinInsightApi>,
): UseScript<LinkedinInsightApi, ScriptStatus> {
  return useRegistryScript(linkedinInsight, input, options)
}

/** The `maplibre` registry script. */
export function useScriptMaplibre(
  input?: MaplibreInput,
  options?: ScriptRegistryOptions<MaplibreApi>,
): UseScript<MaplibreApi, ScriptStatus> {
  return useRegistryScript(maplibre, input ?? {}, options)
}

/** The `mixpanel` registry script. */
export function useScriptMixpanel(
  input: MixpanelInput,
  options?: ScriptRegistryOptions<MixpanelApi>,
): UseScript<MixpanelApi, ScriptStatus> {
  return useRegistryScript(mixpanel, input, options)
}

/** The `npm` registry script. */
export function useScriptNpm(
  input: NpmInput,
  options?: ScriptRegistryOptions<NpmApi>,
): UseScript<NpmApi, ScriptStatus> {
  return useRegistryScript(npm, input, options)
}

/** The `paypal` registry script. */
export function useScriptPaypal(
  input: PaypalInput,
  options?: ScriptRegistryOptions<PaypalApi>,
): UseScript<PaypalApi, ScriptStatus> {
  return useRegistryScript(paypal, input, options)
}

/** The `redditPixel` registry script. */
export function useScriptRedditPixel(
  input: RedditPixelInput,
  options?: ScriptRegistryOptions<RedditPixelApi>,
): UseScript<RedditPixelApi, ScriptStatus> {
  return useRegistryScript(redditPixel, input, options)
}

/** The `rybbit` registry script. */
export function useScriptRybbit(
  input: RybbitInput,
  options?: ScriptRegistryOptions<RybbitApi>,
): UseScript<RybbitApi, ScriptStatus> {
  return useRegistryScript(rybbit, input, options)
}

/** The `segment` registry script. */
export function useScriptSegment(
  input: SegmentInput,
  options?: ScriptRegistryOptions<SegmentApi>,
): UseScript<SegmentApi, ScriptStatus> {
  return useRegistryScript(segment, input, options)
}

/** The `snapchatPixel` registry script. */
export function useScriptSnapchatPixel(
  input: SnapchatPixelInput,
  options?: ScriptRegistryOptions<SnapchatPixelApi>,
): UseScript<SnapchatPixelApi, ScriptStatus> {
  return useRegistryScript(snapchatPixel, input, options)
}

/** The `speedcurve` registry script. */
export function useScriptSpeedcurve(
  input: SpeedcurveInput,
  options?: ScriptRegistryOptions<SpeedcurveApi>,
): UseScript<SpeedcurveApi, ScriptStatus> {
  return useRegistryScript(speedcurve, input, options)
}

/** The `tiktokPixel` registry script. */
export function useScriptTiktokPixel(
  input: TiktokPixelInput,
  options?: ScriptRegistryOptions<TiktokPixelApi>,
): UseScript<TiktokPixelApi, ScriptStatus> {
  return useRegistryScript(tiktokPixel, input, options)
}

/** The `tawk` registry script. */
export function useScriptTawk(
  input: TawkInput,
  options?: ScriptRegistryOptions<TawkApi>,
): UseScript<TawkApi, ScriptStatus> {
  return useRegistryScript(tawk, input, options)
}

/** The `usercentrics` registry script. */
export function useScriptUsercentrics(
  input: UsercentricsInput,
  options?: ScriptRegistryOptions<UsercentricsApi>,
): UseScript<UsercentricsApi, ScriptStatus> {
  return useRegistryScript(usercentrics, input, options)
}

/** The `xEmbed` registry script. */
export function useScriptXEmbed(
  input?: XEmbedInput,
  options?: ScriptRegistryOptions<XEmbedApi>,
): UseScript<XEmbedApi, ScriptStatus> {
  return useRegistryScript(xEmbed, input ?? {}, options)
}

/** The `xPixel` registry script. */
export function useScriptXPixel(
  input: XPixelInput,
  options?: ScriptRegistryOptions<XPixelApi>,
): UseScript<XPixelApi, ScriptStatus> {
  return useRegistryScript(xPixel, input, options)
}

export interface FacadeProps {
  /** `"click"` (default), `"visible"`, `"mouseover"` or a `Promise` that resolves when the script should load. */
  trigger?: FacadeTriggerName | Promise<void>
  /** The placeholder, replacing the default thumbnail. */
  children?: ComponentChildren
  loading?: ComponentChildren
  error?: ComponentChildren
}

type Slots = Partial<Record<FacadeSlotName, ComponentChildren>>

function renderFacade(node: FacadeChild, slots: Slots, extra?: Record<string, unknown>): ComponentChildren {
  if (typeof node === "string") return node
  if ("slot" in node) return slots[node.slot]
  const props: Record<string, unknown> = { ...extra }
  for (const [name, value] of Object.entries(node.attrs)) if (value !== undefined) props[name] = value
  if (node.style) props.style = node.style
  return h(node.tag, props, ...(node.children ?? []).map((child) => renderFacade(child, slots)))
}

const STATES: Record<ScriptStatus, FacadeState> = {
  awaitingLoad: "idle",
  loading: "loading",
  loaded: "loaded",
  error: "error",
  removed: "idle",
}

function Facade({
  name,
  source,
  trigger,
  children,
  loading,
  error,
}: FacadeProps & { name: string; source: FacadeSource }): ComponentChildren {
  const checked = checkFacadeTrigger(name, trigger)
  const model = facadeModel(source)
  const root = useRef<HTMLDivElement>(null)
  const element = useScriptTriggerElement({ trigger: facadeEvents(checked), el: root })
  const script = useRegistryScript(model.entry, model.input, {
    trigger: typeof checked === "string" ? element : checked,
  })
  const state = STATES[script.status]
  const autoplay = useRef<boolean | undefined>(undefined)
  autoplay.current ??= state !== "loaded" && wantsAutoplay(checked)
  const latest = useRef({ model, load: script.load })
  latest.current = { model, load: script.load }
  useEffect(() => {
    const slot = root.current?.querySelector("[data-hamur-facade-player]")
    return state === "loaded" && slot
      ? latest.current.model.mount(slot, latest.current.load, autoplay.current === true)
      : undefined
  }, [state])
  const slots: Slots = { placeholder: children, loading, error }
  const given = { placeholder: children != null, loading: loading != null, error: error != null }
  return renderFacade(facadeTree(model, state, given), slots, { ref: root })
}

/** The thumbnail and a play button; the IFrame API loads on `trigger`, and the player replaces the thumbnail in the same box. */
export function YouTubePlayer(props: YouTubeFacadeProps & FacadeProps): ComponentChildren {
  const { trigger, children, loading, error, ...rest } = props
  return h(
    Facade,
    { name: "YouTubePlayer", source: { kind: "youtube", props: rest }, trigger, loading, error },
    children,
  )
}

/** A play button over the placeholder (children); Vimeo's player script loads on `trigger`. */
export function VimeoPlayer(props: VimeoFacadeProps & FacadeProps): ComponentChildren {
  const { trigger, children, loading, error, ...rest } = props
  return h(Facade, { name: "VimeoPlayer", source: { kind: "vimeo", props: rest }, trigger, loading, error }, children)
}

/** A static map image; the Maps script and the interactive map load on `trigger`. */
export function GoogleMaps(props: MapsFacadeProps & FacadeProps): ComponentChildren {
  const { trigger, children, loading, error, ...rest } = props
  return h(Facade, { name: "GoogleMaps", source: { kind: "maps", props: rest }, trigger, loading, error }, children)
}

/** A chat bubble, fixed bottom right; the Intercom widget loads on `trigger` and opens, and the bubble goes. */
export function IntercomFacade(props: IntercomFacadeProps & FacadeProps): ComponentChildren {
  const { trigger, children, loading, error, ...rest } = props
  return h(
    Facade,
    { name: "IntercomFacade", source: { kind: "intercom", props: rest }, trigger, loading, error },
    children,
  )
}

/** A chat bubble, fixed bottom right; the Crisp chatbox loads on `trigger` and opens, and the bubble goes. */
export function CrispFacade(props: CrispFacadeProps & FacadeProps): ComponentChildren {
  const { trigger, children, loading, error, ...rest } = props
  return h(Facade, { name: "CrispFacade", source: { kind: "crisp", props: rest }, trigger, loading, error }, children)
}

export interface GoogleAnalyticsProps {
  /** The GA4 measurement id. */
  id: string
  trigger?: ScriptTrigger
}

/** GA4 by `trigger` (default `"client"`), and one `page_view` event after each client navigation; renders nothing. */
export function GoogleAnalytics({ id, trigger }: GoogleAnalyticsProps): null {
  useScriptGoogleAnalytics({ id }, triggerOption(trigger))
  useScriptEventPage(googleAnalyticsPageView)
  return null
}

export interface GoogleTagManagerProps {
  /** The container id, `GTM-XXXXXXX`. */
  id: string
  trigger?: ScriptTrigger
}

/** A GTM container by `trigger` (default `"client"`), and a `page_view` dataLayer event after each client navigation; renders nothing. */
export function GoogleTagManager({ id, trigger }: GoogleTagManagerProps): null {
  useScriptGoogleTagManager({ id }, triggerOption(trigger))
  useScriptEventPage(googleTagManagerPageView)
  return null
}
