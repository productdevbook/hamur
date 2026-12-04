import {
  children as resolveChildren,
  createComponent,
  createEffect,
  createSignal,
  omit,
  onCleanup,
  onSettled,
  untrack,
  type Accessor,
  type Component,
} from "solid-js"
import { dynamic, isServer, type JSX } from "@solidjs/web"
import { useApp, useServerHead } from "@hamur/adapter-solid"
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
  styleText,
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
import {
  elementTrigger,
  idleTrigger,
  interactionTrigger,
  wantsFacade,
  type TriggerHandle,
} from "../runtime/triggers.ts"
import type {
  ScriptConsent,
  ScriptPage,
  ScriptInput,
  ScriptProps,
  ScriptStatus,
  ScriptTrigger,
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

export type { ScriptProps }

function useCaller<T>(
  input: string | ScriptInput,
  options: UseScriptOptions<T>,
): { caller: Caller<T>; status: Accessor<ScriptStatus> } {
  const app = useApp()
  const { instance, script, trigger, warmup } = scriptOf(app, input, options)
  if (trigger === "server") useServerHead(serverHead(script))
  const head = warmupHead(app, script, warmup)
  if (head) useServerHead(head)
  const view = useView(instance)
  onSettled(() => {
    instance.start(trigger)
  })
  return view
}

function useView<T>(instance: ScriptInstance<T>): { caller: Caller<T>; status: Accessor<ScriptStatus> } {
  const caller = createCaller(instance)
  const [status, setStatus] = createSignal<ScriptStatus>(instance.status.get())
  if (!isServer) onCleanup(instance.status.subscribe((next) => setStatus(next)))
  onCleanup(() => caller.dispose())
  return { caller, status }
}

/** The `scripts.globals` and `scripts.registry` scripts by name, each as `useScript` returns it; the app plugin loads them on every page. */
export function useScripts(): UseScripts<Accessor<ScriptStatus>> {
  const scripts: Record<string, UseScript<unknown, Accessor<ScriptStatus>>> = {}
  for (const [name, instance] of Object.entries(scriptsOf(useApp()))) {
    const { caller, status } = useView(instance)
    scripts[name] = handleOf(caller, status)
  }
  return scripts as UseScripts<Accessor<ScriptStatus>>
}

/** One script per `key ?? src` for the session; `status` is an accessor, and the callbacks end with the owner. */
export function useScript<T = unknown>(
  input: string | ScriptInput,
  options: UseScriptOptions<T> = {},
): UseScript<T, Accessor<ScriptStatus>> {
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
export function Script<T = unknown>(props: ScriptProps<T>): JSX.Element {
  const own = props
  const input = omit(props, "trigger", "onLoad", "onReady", "onError")
  const { caller } = useCaller<T>(
    untrack(() => ({ ...input })),
    { trigger: untrack(() => own.trigger) },
  )
  onSettled(() =>
    bindCallbacks(caller, {
      onLoad: (value) => own.onLoad?.(value),
      onReady: (value) => own.onReady?.(value),
      onError: (error) => own.onError?.(error),
    }),
  )
  return null
}

function armed(handle: TriggerHandle): Promise<void> {
  onSettled(() => handle.arm())
  return handle.promise
}

/** A promise for `trigger` that resolves after `requestIdleCallback`, or `timeout` ms (default 3000); on the server it never settles. */
export function useScriptTriggerIdleTimeout(options: ScriptTriggerIdleTimeoutOptions = {}): Promise<void> {
  return armed(idleTrigger(options))
}

/** Resolves on the first of `events` on `target` (default `window`); the passive listeners go when one fires or the owner is disposed. */
export function useScriptTriggerInteraction({ events, target }: ScriptTriggerInteractionOptions = {}): Promise<void> {
  return armed(interactionTrigger(events, () => target ?? window))
}

/** Resolves when `el()` is visible, on `"mouseover"` or on the listed events; a facade's click from before hydration counts. */
export function useScriptTriggerElement({
  trigger,
  el,
}: ScriptTriggerElementOptions<Accessor<Element | undefined>>): Promise<void> {
  if (wantsFacade(trigger)) useServerHead(facadeHead())
  return armed(elementTrigger(trigger, el))
}

/** The app's one consent object, a trigger resolved by `accept()`; `consent` is the stored choice, an accessor or a promise. On the server nothing is granted. */
export function useScriptTriggerConsent({
  consent,
  postConsentTrigger,
}: ScriptTriggerConsentOptions<Accessor<boolean>> = {}): ScriptConsent {
  const object = consentOf(useApp(), postConsentTrigger)
  if (isServer || consent === undefined) return object
  if (typeof consent === "function") {
    const follow = followConsent(object)
    createEffect(consent, (value) => {
      follow(value)
    })
  } else readConsent(object, consent)
  return object
}

/** Runs `callback({ title, path })` after each client navigation, once the new head is applied; never on the first load, and it ends when the component unmounts. A no-op on the server. */
export function useScriptEventPage(callback: (page: ScriptPage) => void): void {
  if (isServer) return
  onCleanup(onPageRendered(useApp(), callback))
}

function useRegistryScript<I, T>(
  entry: ScriptRegistryEntry<I, T>,
  input: I,
  options?: ScriptRegistryOptions<T>,
): UseScript<T, Accessor<ScriptStatus>> {
  const prepared = prepareEntry(useApp(), entry, input, options)
  return useScript(prepared.input, prepared.options)
}

/** The `googleAnalytics` registry script. */
export function useScriptGoogleAnalytics(
  input: GoogleAnalyticsInput,
  options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
): UseScript<GoogleAnalyticsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(googleAnalytics, input, options)
}

/** The `googleTagManager` registry script. */
export function useScriptGoogleTagManager(
  input: GoogleTagManagerInput,
  options?: ScriptRegistryOptions<GoogleTagManagerApi>,
): UseScript<GoogleTagManagerApi, Accessor<ScriptStatus>> {
  return useRegistryScript(googleTagManager, input, options)
}

/** The `plausibleAnalytics` registry script. */
export function useScriptPlausibleAnalytics(
  input: PlausibleAnalyticsInput,
  options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
): UseScript<PlausibleAnalyticsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(plausibleAnalytics, input, options)
}

/** The `umamiAnalytics` registry script. */
export function useScriptUmamiAnalytics(
  input: UmamiAnalyticsInput,
  options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
): UseScript<UmamiAnalyticsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(umamiAnalytics, input, options)
}

/** The `fathomAnalytics` registry script. */
export function useScriptFathomAnalytics(
  input: FathomAnalyticsInput,
  options?: ScriptRegistryOptions<FathomAnalyticsApi>,
): UseScript<FathomAnalyticsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(fathomAnalytics, input, options)
}

/** The `cloudflareWebAnalytics` registry script. */
export function useScriptCloudflareWebAnalytics(
  input: CloudflareWebAnalyticsInput,
  options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
): UseScript<CloudflareWebAnalyticsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(cloudflareWebAnalytics, input, options)
}

/** The `vercelAnalytics` registry script. */
export function useScriptVercelAnalytics(
  input?: VercelAnalyticsInput,
  options?: ScriptRegistryOptions<VercelAnalyticsApi>,
): UseScript<VercelAnalyticsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(vercelAnalytics, input ?? {}, options)
}

/** The `posthog` registry script. */
export function useScriptPosthog(
  input: PosthogInput,
  options?: ScriptRegistryOptions<PosthogApi>,
): UseScript<PosthogApi, Accessor<ScriptStatus>> {
  return useRegistryScript(posthog, input, options)
}

/** The `matomoAnalytics` registry script. */
export function useScriptMatomoAnalytics(
  input: MatomoAnalyticsInput,
  options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
): UseScript<MatomoAnalyticsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(matomoAnalytics, input, options)
}

/** The `clarity` registry script. */
export function useScriptClarity(
  input: ClarityInput,
  options?: ScriptRegistryOptions<ClarityApi>,
): UseScript<ClarityApi, Accessor<ScriptStatus>> {
  return useRegistryScript(clarity, input, options)
}

/** The `hotjar` registry script. */
export function useScriptHotjar(
  input: HotjarInput,
  options?: ScriptRegistryOptions<HotjarApi>,
): UseScript<HotjarApi, Accessor<ScriptStatus>> {
  return useRegistryScript(hotjar, input, options)
}

/** The `metaPixel` registry script. */
export function useScriptMetaPixel(
  input: MetaPixelInput,
  options?: ScriptRegistryOptions<MetaPixelApi>,
): UseScript<MetaPixelApi, Accessor<ScriptStatus>> {
  return useRegistryScript(metaPixel, input, options)
}

/** The `stripe` registry script. */
export function useScriptStripe(
  input?: StripeInput,
  options?: ScriptRegistryOptions<StripeApi>,
): UseScript<StripeApi, Accessor<ScriptStatus>> {
  return useRegistryScript(stripe, input ?? {}, options)
}

/** The `intercom` registry script. */
export function useScriptIntercom(
  input: IntercomInput,
  options?: ScriptRegistryOptions<IntercomApi>,
): UseScript<IntercomApi, Accessor<ScriptStatus>> {
  return useRegistryScript(intercom, input, options)
}

/** The `crisp` registry script. */
export function useScriptCrisp(
  input: CrispInput,
  options?: ScriptRegistryOptions<CrispApi>,
): UseScript<CrispApi, Accessor<ScriptStatus>> {
  return useRegistryScript(crisp, input, options)
}

/** The `youtubePlayer` registry script. */
export function useScriptYoutubePlayer(
  input?: YoutubePlayerInput,
  options?: ScriptRegistryOptions<YoutubePlayerApi>,
): UseScript<YoutubePlayerApi, Accessor<ScriptStatus>> {
  return useRegistryScript(youtubePlayer, input ?? {}, options)
}

/** The `vimeoPlayer` registry script. */
export function useScriptVimeoPlayer(
  input?: VimeoPlayerInput,
  options?: ScriptRegistryOptions<VimeoPlayerApi>,
): UseScript<VimeoPlayerApi, Accessor<ScriptStatus>> {
  return useRegistryScript(vimeoPlayer, input ?? {}, options)
}

/** The `googleMaps` registry script. */
export function useScriptGoogleMaps(
  input: GoogleMapsInput,
  options?: ScriptRegistryOptions<GoogleMapsApi>,
): UseScript<GoogleMapsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(googleMaps, input, options)
}

/** The `googleRecaptcha` registry script. */
export function useScriptGoogleRecaptcha(
  input: GoogleRecaptchaInput,
  options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
): UseScript<GoogleRecaptchaApi, Accessor<ScriptStatus>> {
  return useRegistryScript(googleRecaptcha, input, options)
}

/** The `ahrefsAnalytics` registry script. */
export function useScriptAhrefsAnalytics(
  input: AhrefsAnalyticsInput,
  options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
): UseScript<AhrefsAnalyticsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(ahrefsAnalytics, input, options)
}

/** The `bingUet` registry script. */
export function useScriptBingUet(
  input: BingUetInput,
  options?: ScriptRegistryOptions<BingUetApi>,
): UseScript<BingUetApi, Accessor<ScriptStatus>> {
  return useRegistryScript(bingUet, input, options)
}

/** The `blueskyEmbed` registry script. */
export function useScriptBlueskyEmbed(
  input?: BlueskyEmbedInput,
  options?: ScriptRegistryOptions<BlueskyEmbedApi>,
): UseScript<BlueskyEmbedApi, Accessor<ScriptStatus>> {
  return useRegistryScript(blueskyEmbed, input ?? {}, options)
}

/** The `calendly` registry script. */
export function useScriptCalendly(
  input?: CalendlyInput,
  options?: ScriptRegistryOptions<CalendlyApi>,
): UseScript<CalendlyApi, Accessor<ScriptStatus>> {
  return useRegistryScript(calendly, input ?? {}, options)
}

/** The `databuddy` registry script. */
export function useScriptDatabuddy(
  input: DatabuddyInput,
  options?: ScriptRegistryOptions<DatabuddyApi>,
): UseScript<DatabuddyApi, Accessor<ScriptStatus>> {
  return useRegistryScript(databuddy, input, options)
}

/** The `googleAdsense` registry script. */
export function useScriptGoogleAdsense(
  input: GoogleAdsenseInput,
  options?: ScriptRegistryOptions<GoogleAdsenseApi>,
): UseScript<GoogleAdsenseApi, Accessor<ScriptStatus>> {
  return useRegistryScript(googleAdsense, input, options)
}

/** The `googleSignIn` registry script. */
export function useScriptGoogleSignIn(
  input: GoogleSignInInput,
  options?: ScriptRegistryOptions<GoogleSignInApi>,
): UseScript<GoogleSignInApi, Accessor<ScriptStatus>> {
  return useRegistryScript(googleSignIn, input, options)
}

/** The `instagramEmbed` registry script. */
export function useScriptInstagramEmbed(
  input?: InstagramEmbedInput,
  options?: ScriptRegistryOptions<InstagramEmbedApi>,
): UseScript<InstagramEmbedApi, Accessor<ScriptStatus>> {
  return useRegistryScript(instagramEmbed, input ?? {}, options)
}

/** The `leaflet` registry script. */
export function useScriptLeaflet(
  input?: LeafletInput,
  options?: ScriptRegistryOptions<LeafletApi>,
): UseScript<LeafletApi, Accessor<ScriptStatus>> {
  return useRegistryScript(leaflet, input ?? {}, options)
}

/** The `lemonSqueezy` registry script. */
export function useScriptLemonSqueezy(
  input?: LemonSqueezyInput,
  options?: ScriptRegistryOptions<LemonSqueezyApi>,
): UseScript<LemonSqueezyApi, Accessor<ScriptStatus>> {
  return useRegistryScript(lemonSqueezy, input ?? {}, options)
}

/** The `linkedinInsight` registry script. */
export function useScriptLinkedinInsight(
  input: LinkedinInsightInput,
  options?: ScriptRegistryOptions<LinkedinInsightApi>,
): UseScript<LinkedinInsightApi, Accessor<ScriptStatus>> {
  return useRegistryScript(linkedinInsight, input, options)
}

/** The `maplibre` registry script. */
export function useScriptMaplibre(
  input?: MaplibreInput,
  options?: ScriptRegistryOptions<MaplibreApi>,
): UseScript<MaplibreApi, Accessor<ScriptStatus>> {
  return useRegistryScript(maplibre, input ?? {}, options)
}

/** The `mixpanel` registry script. */
export function useScriptMixpanel(
  input: MixpanelInput,
  options?: ScriptRegistryOptions<MixpanelApi>,
): UseScript<MixpanelApi, Accessor<ScriptStatus>> {
  return useRegistryScript(mixpanel, input, options)
}

/** The `npm` registry script. */
export function useScriptNpm(
  input: NpmInput,
  options?: ScriptRegistryOptions<NpmApi>,
): UseScript<NpmApi, Accessor<ScriptStatus>> {
  return useRegistryScript(npm, input, options)
}

/** The `paypal` registry script. */
export function useScriptPaypal(
  input: PaypalInput,
  options?: ScriptRegistryOptions<PaypalApi>,
): UseScript<PaypalApi, Accessor<ScriptStatus>> {
  return useRegistryScript(paypal, input, options)
}

/** The `redditPixel` registry script. */
export function useScriptRedditPixel(
  input: RedditPixelInput,
  options?: ScriptRegistryOptions<RedditPixelApi>,
): UseScript<RedditPixelApi, Accessor<ScriptStatus>> {
  return useRegistryScript(redditPixel, input, options)
}

/** The `rybbit` registry script. */
export function useScriptRybbit(
  input: RybbitInput,
  options?: ScriptRegistryOptions<RybbitApi>,
): UseScript<RybbitApi, Accessor<ScriptStatus>> {
  return useRegistryScript(rybbit, input, options)
}

/** The `segment` registry script. */
export function useScriptSegment(
  input: SegmentInput,
  options?: ScriptRegistryOptions<SegmentApi>,
): UseScript<SegmentApi, Accessor<ScriptStatus>> {
  return useRegistryScript(segment, input, options)
}

/** The `snapchatPixel` registry script. */
export function useScriptSnapchatPixel(
  input: SnapchatPixelInput,
  options?: ScriptRegistryOptions<SnapchatPixelApi>,
): UseScript<SnapchatPixelApi, Accessor<ScriptStatus>> {
  return useRegistryScript(snapchatPixel, input, options)
}

/** The `speedcurve` registry script. */
export function useScriptSpeedcurve(
  input: SpeedcurveInput,
  options?: ScriptRegistryOptions<SpeedcurveApi>,
): UseScript<SpeedcurveApi, Accessor<ScriptStatus>> {
  return useRegistryScript(speedcurve, input, options)
}

/** The `tiktokPixel` registry script. */
export function useScriptTiktokPixel(
  input: TiktokPixelInput,
  options?: ScriptRegistryOptions<TiktokPixelApi>,
): UseScript<TiktokPixelApi, Accessor<ScriptStatus>> {
  return useRegistryScript(tiktokPixel, input, options)
}

/** The `tawk` registry script. */
export function useScriptTawk(
  input: TawkInput,
  options?: ScriptRegistryOptions<TawkApi>,
): UseScript<TawkApi, Accessor<ScriptStatus>> {
  return useRegistryScript(tawk, input, options)
}

/** The `usercentrics` registry script. */
export function useScriptUsercentrics(
  input: UsercentricsInput,
  options?: ScriptRegistryOptions<UsercentricsApi>,
): UseScript<UsercentricsApi, Accessor<ScriptStatus>> {
  return useRegistryScript(usercentrics, input, options)
}

/** The `xEmbed` registry script. */
export function useScriptXEmbed(
  input?: XEmbedInput,
  options?: ScriptRegistryOptions<XEmbedApi>,
): UseScript<XEmbedApi, Accessor<ScriptStatus>> {
  return useRegistryScript(xEmbed, input ?? {}, options)
}

/** The `xPixel` registry script. */
export function useScriptXPixel(
  input: XPixelInput,
  options?: ScriptRegistryOptions<XPixelApi>,
): UseScript<XPixelApi, Accessor<ScriptStatus>> {
  return useRegistryScript(xPixel, input, options)
}

export interface FacadeProps {
  /** `"click"` (default), `"visible"`, `"mouseover"` or a `Promise` that resolves when the script should load. */
  trigger?: FacadeTriggerName | Promise<void>
  /** The placeholder, replacing the default thumbnail. */
  children?: JSX.Element
  loading?: JSX.Element
  error?: JSX.Element
}

const tags = new Map<string, Component<Record<string, unknown>>>()

function tagged(tag: string): Component<Record<string, unknown>> {
  let made = tags.get(tag)
  if (!made) tags.set(tag, (made = dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>))
  return made
}

type FacadeSlots = Record<FacadeSlotName, Accessor<JSX.Element>>

function renderFacade(node: FacadeChild, slots: FacadeSlots): JSX.Element {
  if (typeof node === "string") return node
  if ("slot" in node) return slots[node.slot]()
  const style = styleText(node.style)
  return createComponent(tagged(node.tag), {
    ...node.attrs,
    ...(style === undefined ? {} : { style }),
    children: (node.children ?? []).map((child) => renderFacade(child, slots)),
  })
}

const STATES: Record<ScriptStatus, FacadeState> = {
  awaitingLoad: "idle",
  loading: "loading",
  loaded: "loaded",
  error: "error",
  removed: "idle",
}

function Facade(props: FacadeProps & { name: string; source: () => FacadeSource }): JSX.Element {
  const checked = checkFacadeTrigger(
    props.name,
    untrack(() => props.trigger),
  )
  const model = () => facadeModel(props.source())
  const [root, setRoot] = createSignal<Element>()
  const element = useScriptTriggerElement({ trigger: facadeEvents(checked), el: root })
  const first = untrack(model)
  const script = useRegistryScript(first.entry, first.input, {
    trigger: typeof checked === "string" ? element : checked,
  })
  const autoplay = untrack(script.status) !== "loaded" && wantsAutoplay(checked)
  const placeholder = resolveChildren(() => props.children)
  const loading = resolveChildren(() => props.loading)
  const error = resolveChildren(() => props.error)
  const tree = () =>
    facadeTree(model(), STATES[script.status()], {
      placeholder: placeholder() != null,
      loading: loading() != null,
      error: error() != null,
    })
  createEffect(
    () => script.status() === "loaded",
    (loaded) => {
      const slot = loaded ? untrack(root)?.querySelector("[data-hamur-facade-player]") : undefined
      return slot ? untrack(model).mount(slot, script.load, autoplay) : undefined
    },
  )
  const slots: FacadeSlots = { placeholder, loading, error }
  const attrs = untrack(tree).attrs
  return createComponent(tagged("div"), {
    ref: setRoot,
    "data-hamur-facade": "",
    "data-hamur-facade-kind": attrs["data-hamur-facade-kind"],
    get "aria-busy"() {
      return tree().attrs["aria-busy"]
    },
    get style() {
      return styleText(tree().style)
    },
    get children() {
      return (tree().children ?? []).map((child) => renderFacade(child, slots))
    },
  })
}

/** The thumbnail and a play button; the IFrame API loads on `trigger`, and the player replaces the thumbnail in the same box. */
export function YouTubePlayer(props: YouTubeFacadeProps & FacadeProps): JSX.Element {
  const own = props
  const rest = omit(props, "trigger", "children", "loading", "error")
  return createComponent(Facade, {
    name: "YouTubePlayer",
    source: () => ({ kind: "youtube", props: { ...rest } }),
    get trigger() {
      return own.trigger
    },
    get children() {
      return own.children
    },
    get loading() {
      return own.loading
    },
    get error() {
      return own.error
    },
  })
}

/** A play button over the placeholder (children); Vimeo's player script loads on `trigger`. */
export function VimeoPlayer(props: VimeoFacadeProps & FacadeProps): JSX.Element {
  const own = props
  const rest = omit(props, "trigger", "children", "loading", "error")
  return createComponent(Facade, {
    name: "VimeoPlayer",
    source: () => ({ kind: "vimeo", props: { ...rest } }),
    get trigger() {
      return own.trigger
    },
    get children() {
      return own.children
    },
    get loading() {
      return own.loading
    },
    get error() {
      return own.error
    },
  })
}

/** A static map image; the Maps script and the interactive map load on `trigger`. */
export function GoogleMaps(props: MapsFacadeProps & FacadeProps): JSX.Element {
  const own = props
  const rest = omit(props, "trigger", "children", "loading", "error")
  return createComponent(Facade, {
    name: "GoogleMaps",
    source: () => ({ kind: "maps", props: { ...rest } }),
    get trigger() {
      return own.trigger
    },
    get children() {
      return own.children
    },
    get loading() {
      return own.loading
    },
    get error() {
      return own.error
    },
  })
}

/** A chat bubble, fixed bottom right; the Intercom widget loads on `trigger` and opens, and the bubble goes. */
export function IntercomFacade(props: IntercomFacadeProps & FacadeProps): JSX.Element {
  const own = props
  const rest = omit(props, "trigger", "children", "loading", "error")
  return createComponent(Facade, {
    name: "IntercomFacade",
    source: () => ({ kind: "intercom", props: { ...rest } }),
    get trigger() {
      return own.trigger
    },
    get children() {
      return own.children
    },
    get loading() {
      return own.loading
    },
    get error() {
      return own.error
    },
  })
}

/** A chat bubble, fixed bottom right; the Crisp chatbox loads on `trigger` and opens, and the bubble goes. */
export function CrispFacade(props: CrispFacadeProps & FacadeProps): JSX.Element {
  const own = props
  const rest = omit(props, "trigger", "children", "loading", "error")
  return createComponent(Facade, {
    name: "CrispFacade",
    source: () => ({ kind: "crisp", props: { ...rest } }),
    get trigger() {
      return own.trigger
    },
    get children() {
      return own.children
    },
    get loading() {
      return own.loading
    },
    get error() {
      return own.error
    },
  })
}

export interface GoogleAnalyticsProps {
  /** The GA4 measurement id. */
  id: string
  trigger?: ScriptTrigger
}

/** GA4 by `trigger` (default `"client"`), and one `page_view` event after each client navigation; renders nothing. */
export function GoogleAnalytics(props: GoogleAnalyticsProps): JSX.Element {
  useScriptGoogleAnalytics({ id: untrack(() => props.id) }, triggerOption(untrack(() => props.trigger)))
  useScriptEventPage(googleAnalyticsPageView)
  return null
}

export interface GoogleTagManagerProps {
  /** The container id, `GTM-XXXXXXX`. */
  id: string
  trigger?: ScriptTrigger
}

/** A GTM container by `trigger` (default `"client"`), and a `page_view` dataLayer event after each client navigation; renders nothing. */
export function GoogleTagManager(props: GoogleTagManagerProps): JSX.Element {
  useScriptGoogleTagManager({ id: untrack(() => props.id) }, triggerOption(untrack(() => props.trigger)))
  useScriptEventPage(googleTagManagerPageView)
  return null
}
