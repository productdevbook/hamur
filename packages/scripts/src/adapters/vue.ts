import {
  computed,
  defineComponent,
  h,
  nextTick,
  onMounted,
  onScopeDispose,
  shallowRef,
  watch,
  type PropType,
  type Ref,
  type Slots,
  type VNodeChild,
} from "vue"
import { useApp, useServerHead } from "@hamur/adapter-vue"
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
): { caller: Caller<T>; status: Readonly<Ref<ScriptStatus>> } {
  const app = useApp()
  const { instance, script, trigger, warmup } = scriptOf(app, input, options)
  if (trigger === "server") useServerHead(serverHead(script))
  const head = warmupHead(app, script, warmup)
  if (head) useServerHead(head)
  const view = useView(instance)
  onMounted(() => instance.start(trigger))
  return view
}

function useView<T>(instance: ScriptInstance<T>): { caller: Caller<T>; status: Readonly<Ref<ScriptStatus>> } {
  const caller = createCaller(instance)
  const current = shallowRef(instance.status.get())
  if (typeof document !== "undefined") onScopeDispose(instance.status.subscribe((status) => (current.value = status)))
  onScopeDispose(() => caller.dispose())
  return { caller, status: computed(() => current.value) }
}

/** The `scripts.globals` and `scripts.registry` scripts by name, each as `useScript` returns it; the app plugin loads them on every page. */
export function useScripts(): UseScripts<Readonly<Ref<ScriptStatus>>> {
  const scripts: Record<string, UseScript<unknown, Readonly<Ref<ScriptStatus>>>> = {}
  for (const [name, instance] of Object.entries(scriptsOf(useApp()))) {
    const { caller, status } = useView(instance)
    scripts[name] = handleOf(caller, status)
  }
  return scripts as UseScripts<Readonly<Ref<ScriptStatus>>>
}

/** One script per `key ?? src` for the session; `status` is a read-only ref, and the callbacks end with the component's scope. */
export function useScript<T = unknown>(
  input: string | ScriptInput,
  options: UseScriptOptions<T> = {},
): UseScript<T, Readonly<Ref<ScriptStatus>>> {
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

/** `useScript` with `@load`, `@ready` (every mount) and `@error` tied to the component; renders nothing. `key` is Vue's own attribute, so the instance is named by `src`. */
export const Script = defineComponent({
  name: "Script",
  inheritAttrs: false,
  props: {
    src: { type: String, required: true },
    trigger: { type: [String, Object] as PropType<ScriptTrigger> },
    async: { type: Boolean, default: undefined },
    defer: { type: Boolean, default: undefined },
    type: { type: String },
    nomodule: { type: Boolean, default: undefined },
    integrity: { type: String },
    crossorigin: { type: [String, Boolean] as PropType<ScriptInput["crossorigin"]>, default: undefined },
    referrerpolicy: { type: String as PropType<ReferrerPolicy> },
    onLoad: { type: Function as PropType<ScriptProps["onLoad"]> },
    onReady: { type: Function as PropType<ScriptProps["onReady"]> },
    onError: { type: Function as PropType<ScriptProps["onError"]> },
  },
  setup(props) {
    const { src, async, defer, type, nomodule, integrity, crossorigin, referrerpolicy } = props
    const input: ScriptInput = { src, async, defer, type, nomodule, integrity, crossorigin, referrerpolicy }
    const { caller } = useCaller(input, { trigger: props.trigger })
    let unbind: (() => void) | undefined
    onMounted(() => {
      unbind = bindCallbacks(caller, {
        onLoad: (value) => props.onLoad?.(value),
        onReady: (value) => props.onReady?.(value),
        onError: (error) => props.onError?.(error),
      })
    })
    onScopeDispose(() => unbind?.())
    return () => null
  },
})

function armed(handle: TriggerHandle): Promise<void> {
  let stop: (() => void) | undefined
  onMounted(() => {
    stop = handle.arm()
  })
  onScopeDispose(() => stop?.())
  return handle.promise
}

/** A promise for `trigger` that resolves after `requestIdleCallback`, or `timeout` ms (default 3000); on the server it never settles. */
export function useScriptTriggerIdleTimeout(options: ScriptTriggerIdleTimeoutOptions = {}): Promise<void> {
  return armed(idleTrigger(options))
}

/** Resolves on the first of `events` on `target` (default `window`); the passive listeners go when one fires or the component unmounts. */
export function useScriptTriggerInteraction({ events, target }: ScriptTriggerInteractionOptions = {}): Promise<void> {
  return armed(interactionTrigger(events, () => target ?? window))
}

/** Resolves when `el` is visible, on `"mouseover"` or on the listed events; a facade's click from before hydration counts. */
export function useScriptTriggerElement({
  trigger,
  el,
}: ScriptTriggerElementOptions<Readonly<Ref<Element | null | undefined>>>): Promise<void> {
  if (wantsFacade(trigger)) useServerHead(facadeHead())
  return armed(elementTrigger(trigger, () => el.value))
}

/** The app's one consent object, a trigger resolved by `accept()`; `consent` is the stored choice, a ref or a promise. On the server nothing is granted. */
export function useScriptTriggerConsent({
  consent,
  postConsentTrigger,
}: ScriptTriggerConsentOptions<Readonly<Ref<boolean>>> = {}): ScriptConsent {
  const object = consentOf(useApp(), postConsentTrigger)
  if (typeof document === "undefined" || consent === undefined) return object
  if ("then" in consent) readConsent(object, consent)
  else watch(consent, followConsent(object), { immediate: true })
  return object
}

/** Runs `callback({ title, path })` after each client navigation, once the new head is applied; never on the first load, and it ends when the component unmounts. A no-op on the server. */
export function useScriptEventPage(callback: (page: ScriptPage) => void): void {
  if (typeof document === "undefined") return
  onScopeDispose(onPageRendered(useApp(), callback))
}

function useRegistryScript<I, T>(
  entry: ScriptRegistryEntry<I, T>,
  input: I,
  options?: ScriptRegistryOptions<T>,
): UseScript<T, Readonly<Ref<ScriptStatus>>> {
  const prepared = prepareEntry(useApp(), entry, input, options)
  return useScript(prepared.input, prepared.options)
}

/** The `googleAnalytics` registry script. */
export function useScriptGoogleAnalytics(
  input: GoogleAnalyticsInput,
  options?: ScriptRegistryOptions<GoogleAnalyticsApi>,
): UseScript<GoogleAnalyticsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(googleAnalytics, input, options)
}

/** The `googleTagManager` registry script. */
export function useScriptGoogleTagManager(
  input: GoogleTagManagerInput,
  options?: ScriptRegistryOptions<GoogleTagManagerApi>,
): UseScript<GoogleTagManagerApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(googleTagManager, input, options)
}

/** The `plausibleAnalytics` registry script. */
export function useScriptPlausibleAnalytics(
  input: PlausibleAnalyticsInput,
  options?: ScriptRegistryOptions<PlausibleAnalyticsApi>,
): UseScript<PlausibleAnalyticsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(plausibleAnalytics, input, options)
}

/** The `umamiAnalytics` registry script. */
export function useScriptUmamiAnalytics(
  input: UmamiAnalyticsInput,
  options?: ScriptRegistryOptions<UmamiAnalyticsApi>,
): UseScript<UmamiAnalyticsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(umamiAnalytics, input, options)
}

/** The `fathomAnalytics` registry script. */
export function useScriptFathomAnalytics(
  input: FathomAnalyticsInput,
  options?: ScriptRegistryOptions<FathomAnalyticsApi>,
): UseScript<FathomAnalyticsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(fathomAnalytics, input, options)
}

/** The `cloudflareWebAnalytics` registry script. */
export function useScriptCloudflareWebAnalytics(
  input: CloudflareWebAnalyticsInput,
  options?: ScriptRegistryOptions<CloudflareWebAnalyticsApi>,
): UseScript<CloudflareWebAnalyticsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(cloudflareWebAnalytics, input, options)
}

/** The `vercelAnalytics` registry script. */
export function useScriptVercelAnalytics(
  input?: VercelAnalyticsInput,
  options?: ScriptRegistryOptions<VercelAnalyticsApi>,
): UseScript<VercelAnalyticsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(vercelAnalytics, input ?? {}, options)
}

/** The `posthog` registry script. */
export function useScriptPosthog(
  input: PosthogInput,
  options?: ScriptRegistryOptions<PosthogApi>,
): UseScript<PosthogApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(posthog, input, options)
}

/** The `matomoAnalytics` registry script. */
export function useScriptMatomoAnalytics(
  input: MatomoAnalyticsInput,
  options?: ScriptRegistryOptions<MatomoAnalyticsApi>,
): UseScript<MatomoAnalyticsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(matomoAnalytics, input, options)
}

/** The `clarity` registry script. */
export function useScriptClarity(
  input: ClarityInput,
  options?: ScriptRegistryOptions<ClarityApi>,
): UseScript<ClarityApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(clarity, input, options)
}

/** The `hotjar` registry script. */
export function useScriptHotjar(
  input: HotjarInput,
  options?: ScriptRegistryOptions<HotjarApi>,
): UseScript<HotjarApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(hotjar, input, options)
}

/** The `metaPixel` registry script. */
export function useScriptMetaPixel(
  input: MetaPixelInput,
  options?: ScriptRegistryOptions<MetaPixelApi>,
): UseScript<MetaPixelApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(metaPixel, input, options)
}

/** The `stripe` registry script. */
export function useScriptStripe(
  input?: StripeInput,
  options?: ScriptRegistryOptions<StripeApi>,
): UseScript<StripeApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(stripe, input ?? {}, options)
}

/** The `intercom` registry script. */
export function useScriptIntercom(
  input: IntercomInput,
  options?: ScriptRegistryOptions<IntercomApi>,
): UseScript<IntercomApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(intercom, input, options)
}

/** The `crisp` registry script. */
export function useScriptCrisp(
  input: CrispInput,
  options?: ScriptRegistryOptions<CrispApi>,
): UseScript<CrispApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(crisp, input, options)
}

/** The `youtubePlayer` registry script. */
export function useScriptYoutubePlayer(
  input?: YoutubePlayerInput,
  options?: ScriptRegistryOptions<YoutubePlayerApi>,
): UseScript<YoutubePlayerApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(youtubePlayer, input ?? {}, options)
}

/** The `vimeoPlayer` registry script. */
export function useScriptVimeoPlayer(
  input?: VimeoPlayerInput,
  options?: ScriptRegistryOptions<VimeoPlayerApi>,
): UseScript<VimeoPlayerApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(vimeoPlayer, input ?? {}, options)
}

/** The `googleMaps` registry script. */
export function useScriptGoogleMaps(
  input: GoogleMapsInput,
  options?: ScriptRegistryOptions<GoogleMapsApi>,
): UseScript<GoogleMapsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(googleMaps, input, options)
}

/** The `googleRecaptcha` registry script. */
export function useScriptGoogleRecaptcha(
  input: GoogleRecaptchaInput,
  options?: ScriptRegistryOptions<GoogleRecaptchaApi>,
): UseScript<GoogleRecaptchaApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(googleRecaptcha, input, options)
}

/** The `ahrefsAnalytics` registry script. */
export function useScriptAhrefsAnalytics(
  input: AhrefsAnalyticsInput,
  options?: ScriptRegistryOptions<AhrefsAnalyticsApi>,
): UseScript<AhrefsAnalyticsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(ahrefsAnalytics, input, options)
}

/** The `bingUet` registry script. */
export function useScriptBingUet(
  input: BingUetInput,
  options?: ScriptRegistryOptions<BingUetApi>,
): UseScript<BingUetApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(bingUet, input, options)
}

/** The `blueskyEmbed` registry script. */
export function useScriptBlueskyEmbed(
  input?: BlueskyEmbedInput,
  options?: ScriptRegistryOptions<BlueskyEmbedApi>,
): UseScript<BlueskyEmbedApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(blueskyEmbed, input ?? {}, options)
}

/** The `calendly` registry script. */
export function useScriptCalendly(
  input?: CalendlyInput,
  options?: ScriptRegistryOptions<CalendlyApi>,
): UseScript<CalendlyApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(calendly, input ?? {}, options)
}

/** The `databuddy` registry script. */
export function useScriptDatabuddy(
  input: DatabuddyInput,
  options?: ScriptRegistryOptions<DatabuddyApi>,
): UseScript<DatabuddyApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(databuddy, input, options)
}

/** The `googleAdsense` registry script. */
export function useScriptGoogleAdsense(
  input: GoogleAdsenseInput,
  options?: ScriptRegistryOptions<GoogleAdsenseApi>,
): UseScript<GoogleAdsenseApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(googleAdsense, input, options)
}

/** The `googleSignIn` registry script. */
export function useScriptGoogleSignIn(
  input: GoogleSignInInput,
  options?: ScriptRegistryOptions<GoogleSignInApi>,
): UseScript<GoogleSignInApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(googleSignIn, input, options)
}

/** The `instagramEmbed` registry script. */
export function useScriptInstagramEmbed(
  input?: InstagramEmbedInput,
  options?: ScriptRegistryOptions<InstagramEmbedApi>,
): UseScript<InstagramEmbedApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(instagramEmbed, input ?? {}, options)
}

/** The `leaflet` registry script. */
export function useScriptLeaflet(
  input?: LeafletInput,
  options?: ScriptRegistryOptions<LeafletApi>,
): UseScript<LeafletApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(leaflet, input ?? {}, options)
}

/** The `lemonSqueezy` registry script. */
export function useScriptLemonSqueezy(
  input?: LemonSqueezyInput,
  options?: ScriptRegistryOptions<LemonSqueezyApi>,
): UseScript<LemonSqueezyApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(lemonSqueezy, input ?? {}, options)
}

/** The `linkedinInsight` registry script. */
export function useScriptLinkedinInsight(
  input: LinkedinInsightInput,
  options?: ScriptRegistryOptions<LinkedinInsightApi>,
): UseScript<LinkedinInsightApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(linkedinInsight, input, options)
}

/** The `maplibre` registry script. */
export function useScriptMaplibre(
  input?: MaplibreInput,
  options?: ScriptRegistryOptions<MaplibreApi>,
): UseScript<MaplibreApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(maplibre, input ?? {}, options)
}

/** The `mixpanel` registry script. */
export function useScriptMixpanel(
  input: MixpanelInput,
  options?: ScriptRegistryOptions<MixpanelApi>,
): UseScript<MixpanelApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(mixpanel, input, options)
}

/** The `npm` registry script. */
export function useScriptNpm(
  input: NpmInput,
  options?: ScriptRegistryOptions<NpmApi>,
): UseScript<NpmApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(npm, input, options)
}

/** The `paypal` registry script. */
export function useScriptPaypal(
  input: PaypalInput,
  options?: ScriptRegistryOptions<PaypalApi>,
): UseScript<PaypalApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(paypal, input, options)
}

/** The `redditPixel` registry script. */
export function useScriptRedditPixel(
  input: RedditPixelInput,
  options?: ScriptRegistryOptions<RedditPixelApi>,
): UseScript<RedditPixelApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(redditPixel, input, options)
}

/** The `rybbit` registry script. */
export function useScriptRybbit(
  input: RybbitInput,
  options?: ScriptRegistryOptions<RybbitApi>,
): UseScript<RybbitApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(rybbit, input, options)
}

/** The `segment` registry script. */
export function useScriptSegment(
  input: SegmentInput,
  options?: ScriptRegistryOptions<SegmentApi>,
): UseScript<SegmentApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(segment, input, options)
}

/** The `snapchatPixel` registry script. */
export function useScriptSnapchatPixel(
  input: SnapchatPixelInput,
  options?: ScriptRegistryOptions<SnapchatPixelApi>,
): UseScript<SnapchatPixelApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(snapchatPixel, input, options)
}

/** The `speedcurve` registry script. */
export function useScriptSpeedcurve(
  input: SpeedcurveInput,
  options?: ScriptRegistryOptions<SpeedcurveApi>,
): UseScript<SpeedcurveApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(speedcurve, input, options)
}

/** The `tiktokPixel` registry script. */
export function useScriptTiktokPixel(
  input: TiktokPixelInput,
  options?: ScriptRegistryOptions<TiktokPixelApi>,
): UseScript<TiktokPixelApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(tiktokPixel, input, options)
}

/** The `tawk` registry script. */
export function useScriptTawk(
  input: TawkInput,
  options?: ScriptRegistryOptions<TawkApi>,
): UseScript<TawkApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(tawk, input, options)
}

/** The `usercentrics` registry script. */
export function useScriptUsercentrics(
  input: UsercentricsInput,
  options?: ScriptRegistryOptions<UsercentricsApi>,
): UseScript<UsercentricsApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(usercentrics, input, options)
}

/** The `xEmbed` registry script. */
export function useScriptXEmbed(
  input?: XEmbedInput,
  options?: ScriptRegistryOptions<XEmbedApi>,
): UseScript<XEmbedApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(xEmbed, input ?? {}, options)
}

/** The `xPixel` registry script. */
export function useScriptXPixel(
  input: XPixelInput,
  options?: ScriptRegistryOptions<XPixelApi>,
): UseScript<XPixelApi, Readonly<Ref<ScriptStatus>>> {
  return useRegistryScript(xPixel, input, options)
}

type FacadeSlots = Record<FacadeSlotName, (() => VNodeChild) | undefined>

function renderFacade(node: FacadeChild, slots: FacadeSlots, extra?: Record<string, unknown>): VNodeChild {
  if (typeof node === "string") return node
  if ("slot" in node) return slots[node.slot]?.()
  const props: Record<string, unknown> = { ...extra }
  for (const [name, value] of Object.entries(node.attrs)) if (value !== undefined) props[name] = value
  if (node.style) props.style = node.style
  return h(
    node.tag,
    props,
    node.children?.map((child) => renderFacade(child, slots)),
  )
}

const STATES: Record<ScriptStatus, FacadeState> = {
  awaitingLoad: "idle",
  loading: "loading",
  loaded: "loaded",
  error: "error",
  removed: "idle",
}

const facadeTrigger = { trigger: { type: [String, Object] as PropType<FacadeTriggerName | Promise<void>> } }

/** The setup of a facade: its trigger and script, the player once the script is loaded, and the render function. */
function facadeSetup(
  name: string,
  source: () => FacadeSource,
  trigger: FacadeTriggerName | Promise<void> | undefined,
  slots: Slots,
): () => VNodeChild {
  const checked = checkFacadeTrigger(name, trigger)
  const first = facadeModel(source())
  const root = shallowRef<Element | null>(null)
  const element = useScriptTriggerElement({ trigger: facadeEvents(checked), el: root })
  const script = useRegistryScript(first.entry, first.input, {
    trigger: typeof checked === "string" ? element : checked,
  })
  const autoplay = script.status.value !== "loaded" && wantsAutoplay(checked)
  let unmount: (() => void) | undefined
  const sync = async (status: ScriptStatus) => {
    unmount?.()
    unmount = undefined
    if (status !== "loaded") return
    await nextTick()
    const slot = root.value?.querySelector("[data-hamur-facade-player]")
    if (slot) unmount = facadeModel(source()).mount(slot, script.load, autoplay)
  }
  onMounted(() => {
    void sync(script.status.value)
    watch(script.status, (status) => void sync(status))
  })
  onScopeDispose(() => unmount?.())
  return () => {
    const given = {
      placeholder: slots.default !== undefined,
      loading: slots.loading !== undefined,
      error: slots.error !== undefined,
    }
    return renderFacade(
      facadeTree(facadeModel(source()), STATES[script.status.value], given),
      { placeholder: slots.default, loading: slots.loading, error: slots.error },
      { ref: root },
    )
  }
}

/** The thumbnail and a play button; the IFrame API loads on `trigger`, and the player replaces the thumbnail in the same box. The default slot is the placeholder; `#loading` and `#error` show while the script loads and when it fails. */
export const YouTubePlayer = defineComponent({
  name: "YouTubePlayer",
  props: {
    videoId: { type: String, required: true },
    title: { type: String },
    playerVars: { type: Object as PropType<Record<string, string | number>> },
    ratio: { type: Number },
    host: { type: String },
    ...facadeTrigger,
  },
  setup(props, { slots }) {
    const props_ = (): YouTubeFacadeProps => ({
      videoId: props.videoId,
      title: props.title,
      playerVars: props.playerVars,
      ratio: props.ratio,
      host: props.host,
    })
    return facadeSetup("YouTubePlayer", () => ({ kind: "youtube", props: props_() }), props.trigger, slots)
  },
})

/** A play button over the placeholder (the default slot); Vimeo's player script loads on `trigger`. */
export const VimeoPlayer = defineComponent({
  name: "VimeoPlayer",
  props: {
    videoId: { type: [String, Number] as PropType<string | number>, required: true },
    title: { type: String },
    ratio: { type: Number },
    ...facadeTrigger,
  },
  setup(props, { slots }) {
    const props_ = (): VimeoFacadeProps => ({ videoId: props.videoId, title: props.title, ratio: props.ratio })
    return facadeSetup("VimeoPlayer", () => ({ kind: "vimeo", props: props_() }), props.trigger, slots)
  },
})

/** A static map image; the Maps script and the interactive map load on `trigger`. */
export const GoogleMaps = defineComponent({
  name: "GoogleMaps",
  props: {
    apiKey: { type: String, required: true },
    center: { type: Object as PropType<MapsFacadeProps["center"]>, required: true },
    zoom: { type: Number, required: true },
    markers: { type: Array as PropType<MapsFacadeProps["markers"]> },
    ratio: { type: Number },
    ...facadeTrigger,
  },
  setup(props, { slots }) {
    const props_ = (): MapsFacadeProps => ({
      apiKey: props.apiKey,
      center: props.center,
      zoom: props.zoom,
      markers: props.markers,
      ratio: props.ratio,
    })
    return facadeSetup("GoogleMaps", () => ({ kind: "maps", props: props_() }), props.trigger, slots)
  },
})

/** A chat bubble, fixed bottom right; the Intercom widget loads on `trigger` and opens, and the bubble goes. The default slot is the bubble's content; `#loading` and `#error` show while the script loads and when it fails. */
export const IntercomFacade = defineComponent({
  name: "IntercomFacade",
  props: { appId: { type: String, required: true }, ...facadeTrigger },
  setup(props, { slots }) {
    return facadeSetup(
      "IntercomFacade",
      () => ({ kind: "intercom", props: { appId: props.appId } }),
      props.trigger,
      slots,
    )
  },
})

/** A chat bubble, fixed bottom right; the Crisp chatbox loads on `trigger` and opens, and the bubble goes. */
export const CrispFacade = defineComponent({
  name: "CrispFacade",
  props: { websiteId: { type: String, required: true }, ...facadeTrigger },
  setup(props, { slots }) {
    return facadeSetup(
      "CrispFacade",
      () => ({ kind: "crisp", props: { websiteId: props.websiteId } }),
      props.trigger,
      slots,
    )
  },
})

/** GA4 by `trigger` (default `"client"`), and one `page_view` event after each client navigation; renders nothing. */
export const GoogleAnalytics = defineComponent({
  name: "GoogleAnalytics",
  props: { id: { type: String, required: true }, trigger: { type: [String, Object] as PropType<ScriptTrigger> } },
  setup(props) {
    useScriptGoogleAnalytics({ id: props.id }, triggerOption(props.trigger))
    useScriptEventPage(googleAnalyticsPageView)
    return () => null
  },
})

/** A GTM container by `trigger` (default `"client"`), and a `page_view` dataLayer event after each client navigation; renders nothing. */
export const GoogleTagManager = defineComponent({
  name: "GoogleTagManager",
  props: { id: { type: String, required: true }, trigger: { type: [String, Object] as PropType<ScriptTrigger> } },
  setup(props) {
    useScriptGoogleTagManager({ id: props.id }, triggerOption(props.trigger))
    useScriptEventPage(googleTagManagerPageView)
    return () => null
  },
})
