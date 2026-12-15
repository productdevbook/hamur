import type { AppContext } from "hamur/app"
import crisp from "../registry/crisp.ts"
import googleMaps from "../registry/google-maps.ts"
import intercom from "../registry/intercom.ts"
import vimeoPlayer from "../registry/vimeo-player.ts"
import youtubePlayer from "../registry/youtube-player.ts"
import type { ScriptPage, ScriptRegistryEntry } from "../types.ts"
import { gtagOf } from "./consent-mode.ts"
import { checkEntryInput, httpURL, shown, withQuery } from "./input-schema.ts"
import { prepareEntry, scriptOf } from "./registry.ts"
import { elementTrigger, type ElementTrigger } from "./triggers.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6314 } from "../diagnostics/HAMUR_E6314.ts"
import { HAMUR_E6315 } from "../diagnostics/HAMUR_E6315.ts"
import { HAMUR_E6327 } from "../diagnostics/HAMUR_E6327.ts"
import { HAMUR_E6319 } from "../diagnostics/HAMUR_E6319.ts"

export type FacadeKind = "youtube" | "vimeo" | "maps" | "intercom" | "crisp"

/** `"click"`, `"visible"` or `"mouseover"`; a component also takes a `Promise`. */
export type FacadeTriggerName = "click" | "visible" | "mouseover"

export interface YouTubeFacadeProps {
  videoId: string
  title?: string
  playerVars?: Record<string, string | number>
  /** Width over height; default `16 / 9`. */
  ratio?: number
  /** The player's origin; default `https://www.youtube-nocookie.com`. */
  host?: string
}

export interface VimeoFacadeProps {
  videoId: string | number
  title?: string
  ratio?: number
}

export interface LatLng {
  lat: number
  lng: number
}

export interface MapsFacadeProps {
  apiKey: string
  center: LatLng
  zoom: number
  markers?: LatLng[]
  ratio?: number
}

export interface IntercomFacadeProps {
  /** The workspace's app id. */
  appId: string
}

export interface CrispFacadeProps {
  /** The website id (`CRISP_WEBSITE_ID`). */
  websiteId: string
}

/** What a component turns into a model; the html markup carries it as JSON for the client enhancer. */
export type FacadeSource =
  | { kind: "youtube"; props: YouTubeFacadeProps }
  | { kind: "vimeo"; props: VimeoFacadeProps }
  | { kind: "maps"; props: MapsFacadeProps }
  | { kind: "intercom"; props: IntercomFacadeProps }
  | { kind: "crisp"; props: CrispFacadeProps }

export interface FacadeModel {
  readonly kind: FacadeKind
  /** The play button's accessible name. */
  readonly label: string
  /** A fixed chat bubble: no reserved box, and it is gone once the widget is loaded. */
  readonly bubble?: boolean
  readonly thumbnail: string | undefined
  readonly ratio: number
  readonly entry: ScriptRegistryEntry<any, any>
  readonly input: Record<string, unknown>
  /** Creates the player or map in `slot` once `load()` gives the script's API; the returned function ends it. */
  mount(slot: Element, load: () => Promise<any>, autoplay: boolean): () => void
}

const DEFAULT_RATIO = 16 / 9
const YOUTUBE_ID = /^[\w-]{11}$/
const VIMEO_ID = /^\d{1,12}$/

const ratioOf = (name: string, ratio: unknown): number => {
  if (ratio === undefined) return DEFAULT_RATIO
  if (typeof ratio !== "number" || !Number.isFinite(ratio) || ratio <= 0)
    throw new DiagnosticError(HAMUR_E6314, {
      subject: `${name} ratio`,
      expected: "a positive number",
      shown: shown(ratio),
    })
  return ratio
}

const titleOf = (name: string, title: unknown): string | undefined => {
  if (title !== undefined && typeof title !== "string")
    throw new DiagnosticError(HAMUR_E6314, { subject: `${name} title`, expected: "a string", shown: shown(title) })
  return title === "" ? undefined : title
}

const playLabel = (title: string | undefined) => (title ? `Play video: ${title}` : "Play video")

/** Runs `create` with the API once `load()` gives it, unless the returned function ran first; a failed load stays with the script's own `error` status. */
function mounted(
  load: () => Promise<any>,
  create: (api: any, target: HTMLElement) => void | Promise<void>,
  slot: Element,
  destroy: () => void,
): () => void {
  let stopped = false
  void load()
    .then(async (api) => {
      if (stopped || !api) return
      const target = document.createElement("div")
      slot.append(target)
      await create(api, target)
    })
    .catch(() => {})
  return () => {
    stopped = true
    try {
      destroy()
    } catch {}
    slot.replaceChildren()
  }
}

const youtubeReady = (YT: any): Promise<void> =>
  new Promise((resolve) => {
    if (
      YT.loaded === 1 ||
      (YT.loaded === undefined && typeof YT.Player === "function") ||
      typeof YT.ready !== "function"
    )
      resolve()
    else YT.ready(resolve)
  })

function youtube({
  videoId,
  title,
  playerVars,
  ratio,
  host = "https://www.youtube-nocookie.com",
}: YouTubeFacadeProps): FacadeModel {
  if (typeof videoId !== "string" || !YOUTUBE_ID.test(videoId))
    throw new DiagnosticError(HAMUR_E6314, {
      subject: `YouTubePlayer videoId`,
      expected: "an 11-character YouTube video id",
      shown: shown(videoId),
    })
  const hostProblem = httpURL(host)
  if (hostProblem) throw new DiagnosticError(HAMUR_E6327, { problem: hostProblem })
  const name = titleOf("YouTubePlayer", title)
  const origin = new URL(host).origin
  return {
    kind: "youtube",
    label: playLabel(name),
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    ratio: ratioOf("YouTubePlayer", ratio),
    entry: youtubePlayer,
    input: {},
    mount(slot, load, autoplay) {
      let player: { destroy?(): void } | undefined
      return mounted(
        load,
        async ({ YT }, target) => {
          await youtubeReady(YT)
          player = new YT.Player(target, {
            videoId,
            host: origin,
            width: "100%",
            height: "100%",
            playerVars: { autoplay: autoplay ? 1 : 0, playsinline: 1, ...playerVars },
            events: {
              onReady: (event: { target: { getIframe?(): Element } }) =>
                name && event.target.getIframe?.().setAttribute("title", name),
            },
          })
        },
        slot,
        () => player?.destroy?.(),
      )
    },
  }
}

function vimeo({ videoId, title, ratio }: VimeoFacadeProps): FacadeModel {
  const id = String(videoId)
  if ((typeof videoId !== "string" && typeof videoId !== "number") || !VIMEO_ID.test(id))
    throw new DiagnosticError(HAMUR_E6314, {
      subject: `VimeoPlayer videoId`,
      expected: "a numeric Vimeo video id",
      shown: shown(videoId),
    })
  const name = titleOf("VimeoPlayer", title)
  return {
    kind: "vimeo",
    label: playLabel(name),
    thumbnail: undefined,
    ratio: ratioOf("VimeoPlayer", ratio),
    entry: vimeoPlayer,
    input: {},
    mount(slot, load, autoplay) {
      let player: { destroy?(): Promise<void> | void } | undefined
      return mounted(
        load,
        ({ Vimeo }, target) => {
          player = new Vimeo.Player(target, { id: Number(id), autoplay, dnt: true })
          const frame = target.querySelector("iframe")
          if (frame) {
            frame.style.width = "100%"
            frame.style.height = "100%"
            if (name) frame.title = name
          }
        },
        slot,
        () => void Promise.resolve(player?.destroy?.()).catch(() => {}),
      )
    },
  }
}

const coordinate = (name: string, point: unknown): LatLng => {
  const { lat, lng } = (point ?? {}) as Partial<LatLng>
  if (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90)
    throw new DiagnosticError(HAMUR_E6314, {
      subject: `GoogleMaps ${name}.lat`,
      expected: "a number from -90 to 90",
      shown: shown(lat),
    })
  if (typeof lng !== "number" || !Number.isFinite(lng) || lng < -180 || lng > 180)
    throw new DiagnosticError(HAMUR_E6314, {
      subject: `GoogleMaps ${name}.lng`,
      expected: "a number from -180 to 180",
      shown: shown(lng),
    })
  return { lat, lng }
}

const STATIC_WIDTH = 640

function maps({ apiKey, center, zoom, markers = [], ratio }: MapsFacadeProps): FacadeModel {
  if (typeof apiKey !== "string" || apiKey === "")
    throw new DiagnosticError(HAMUR_E6314, {
      subject: `GoogleMaps apiKey`,
      expected: "a non-empty string",
      shown: shown(apiKey),
    })
  if (typeof zoom !== "number" || !Number.isInteger(zoom) || zoom < 0 || zoom > 21)
    throw new DiagnosticError(HAMUR_E6314, {
      subject: `GoogleMaps zoom`,
      expected: "an integer from 0 to 21",
      shown: shown(zoom),
    })
  if (!Array.isArray(markers))
    throw new DiagnosticError(HAMUR_E6314, {
      subject: `GoogleMaps markers`,
      expected: "a list of { lat, lng }",
      shown: shown(markers),
    })
  const middle = coordinate("center", center)
  const points = markers.map((marker, index) => coordinate(`markers[${index}]`, marker))
  const aspect = ratioOf("GoogleMaps", ratio)
  const height = Math.min(STATIC_WIDTH, Math.max(1, Math.round(STATIC_WIDTH / aspect)))
  const at = ({ lat, lng }: LatLng) => `${lat},${lng}`
  return {
    kind: "maps",
    label: "Load interactive map",
    thumbnail: withQuery("https://maps.googleapis.com/maps/api/staticmap", {
      center: at(middle),
      zoom: String(zoom),
      size: `${STATIC_WIDTH}x${height}`,
      scale: "2",
      markers: points.length ? points.map(at).join("|") : undefined,
      key: apiKey,
    }),
    ratio: aspect,
    entry: googleMaps,
    input: { apiKey },
    mount(slot, load) {
      return mounted(
        load,
        async ({ maps: api }, target) => {
          const [{ Map }, { Marker }] = await Promise.all([
            api.importLibrary("maps") as Promise<any>,
            api.importLibrary("marker") as Promise<any>,
          ])
          const map = new Map(target, { center: middle, zoom })
          for (const position of points) new Marker({ map, position })
        },
        slot,
        () => {},
      )
    },
  }
}

const BUBBLE_LABEL = "Open chat"

function chat(
  kind: "intercom" | "crisp",
  entry: ScriptRegistryEntry<any, any>,
  component: string,
  prop: string,
  key: string,
  value: unknown,
  open: (api: any) => void,
): FacadeModel {
  let input: Record<string, unknown>
  try {
    input = checkEntryInput(entry, { [key]: value }, `scripts: ${component}`) as Record<string, unknown>
  } catch (error) {
    if (!(error instanceof DiagnosticError) || error.code !== HAMUR_E6319.code) throw error
    throw new DiagnosticError(HAMUR_E6319, {
      label: `scripts: ${component}`,
      issue: error.text.replace(`scripts: ${component} has an invalid input: ${key} `, `${prop} `),
    })
  }
  return {
    kind,
    label: BUBBLE_LABEL,
    bubble: true,
    thumbnail: undefined,
    ratio: 1,
    entry,
    input,
    mount(slot, load, autoplay) {
      return mounted(
        load,
        (api) => void (autoplay && open(api)),
        slot,
        () => {},
      )
    },
  }
}

/** The checked facade of `source`; a bad prop throws `scripts: <Component> <prop> …`. */
export function facadeModel(source: FacadeSource): FacadeModel {
  if (source.kind === "youtube") return youtube(source.props)
  if (source.kind === "vimeo") return vimeo(source.props)
  if (source.kind === "intercom")
    return chat("intercom", intercom, "IntercomFacade", "appId", "appId", source.props?.appId, ({ Intercom }) =>
      Intercom("show"),
    )
  if (source.kind === "crisp")
    return chat("crisp", crisp, "CrispFacade", "websiteId", "id", source.props?.websiteId, ({ $crisp }) =>
      $crisp.push(["do", "chat:open"]),
    )
  return maps(source.props)
}

/** `{ trigger }` when set, so an unset prop leaves the script's own default. */
export const triggerOption = <T>(trigger: T | undefined): { trigger?: T } => (trigger === undefined ? {} : { trigger })

const isThenable = (value: unknown): value is Promise<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

/** `undefined` is `"click"`; anything but the three names and a promise throws. */
export function checkFacadeTrigger(component: string, trigger: unknown): FacadeTriggerName | Promise<void> {
  if (trigger === undefined) return "click"
  if (trigger === "click" || trigger === "visible" || trigger === "mouseover") return trigger
  if (isThenable(trigger)) return trigger as Promise<void>
  throw new DiagnosticError(HAMUR_E6315, {
    component,
    allowed: '"click", "visible", "mouseover" or a Promise',
    shown: shown(trigger),
  })
}

/** The element trigger a facade's name stands for; a click always loads, so a touch screen needs no hover. */
export const facadeEvents = (trigger: FacadeTriggerName | Promise<void>): ElementTrigger =>
  trigger === "visible" ? "visible" : trigger === "mouseover" ? ["mouseover", "click"] : ["click"]

/** A facade the user opened plays at once; one that loaded by its own (visible, a promise) waits for the player's own button. */
export const wantsAutoplay = (trigger: FacadeTriggerName | Promise<void>): boolean =>
  trigger === "click" || trigger === "mouseover"

export type FacadeState = "idle" | "loading" | "loaded" | "error"

export type FacadeSlotName = "placeholder" | "loading" | "error"

export interface FacadeNode {
  tag: string
  attrs: Record<string, string | undefined>
  style?: Record<string, string>
  children?: FacadeChild[]
}

export type FacadeChild = FacadeNode | string | { slot: FacadeSlotName }

const FILL = { position: "absolute", top: "0", left: "0", width: "100%", height: "100%" }

export const playerStyle = FILL

const BUBBLE: Record<string, string> = {
  position: "fixed",
  right: "20px",
  bottom: "20px",
  zIndex: "2147483000",
  width: "56px",
  height: "56px",
  overflow: "hidden",
  borderRadius: "50%",
  background: "#1f2937",
  boxShadow: "0 2px 12px rgba(0,0,0,.3)",
}

const overlay = { ...FILL, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }

/**
 * The markup of a facade as one tree every adapter turns into its own elements. `html` is the server render of the html
 * adapter: it adds the source and trigger for the client enhancer, and the loading and error content hidden, for it to show.
 */
export function facadeTree(
  model: FacadeModel,
  state: FacadeState,
  given: Record<FacadeSlotName, boolean>,
  options: { html?: { source: FacadeSource; trigger: FacadeTriggerName } } = {},
): FacadeNode {
  const { html } = options
  const attrs: FacadeNode["attrs"] = {
    "data-hamur-facade": "",
    "data-hamur-facade-kind": model.kind,
    "data-hamur-facade-source": html && JSON.stringify(html.source),
    "data-hamur-facade-trigger": html?.trigger,
    "aria-busy": state === "loading" ? "true" : undefined,
  }
  const style: Record<string, string> = model.bubble
    ? BUBBLE
    : { position: "relative", overflow: "hidden", width: "100%", aspectRatio: String(model.ratio), background: "#111" }
  if (state === "loaded")
    return {
      tag: "div",
      attrs,
      style: model.bubble ? { display: "none" } : style,
      children: [{ tag: "div", attrs: { "data-hamur-facade-player": "" }, style: FILL }],
    }
  const children: FacadeChild[] = []
  if (given.placeholder)
    children.push({
      tag: "div",
      attrs: { "data-hamur-facade-placeholder": "" },
      style: overlay,
      children: [{ slot: "placeholder" }],
    })
  else if (model.thumbnail)
    children.push({
      tag: "img",
      attrs: {
        src: model.thumbnail,
        alt: "",
        loading: "lazy",
        referrerPolicy: model.kind === "maps" ? "strict-origin-when-cross-origin" : undefined,
      },
      style: { ...FILL, objectFit: "cover" },
    })
  children.push({
    tag: "button",
    attrs: { type: "button", "aria-label": model.label },
    style: {
      ...FILL,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "0",
      border: "0",
      background: "transparent",
      cursor: "pointer",
    },
    children: [
      model.bubble
        ? {
            tag: "span",
            attrs: { "aria-hidden": "true" },
            style: { fontSize: "26px", color: "#fff" },
            children: given.placeholder ? [] : ["💬"],
          }
        : {
            tag: "span",
            attrs: { "aria-hidden": "true" },
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "68px",
              height: "48px",
              borderRadius: "12px",
              background: "rgba(0,0,0,.7)",
              color: "#fff",
              fontSize: "20px",
            },
            children: ["▶"],
          },
    ],
  })
  for (const name of ["loading", "error"] as const) {
    if (!given[name] || !(html || state === name)) continue
    children.push({
      tag: "div",
      attrs: { [`data-hamur-facade-${name}`]: "" },
      style: { ...overlay, pointerEvents: "none", ...(html ? { display: "none" } : {}) },
      children: [{ slot: name }],
    })
  }
  return { tag: "div", attrs, style, children }
}

const dashed = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

export const styleText = (style: Record<string, string> | undefined): string | undefined =>
  style
    ? Object.entries(style)
        .map(([name, value]) => `${dashed(name)}:${value}`)
        .join(";")
    : undefined

const escaped = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")

/** html: the tree as a string; `slots` is the markup the app gave, left as it is. */
export function facadeHtml(node: FacadeChild, slots: Partial<Record<FacadeSlotName, string>>): string {
  if (typeof node === "string") return node
  if ("slot" in node) return slots[node.slot] ?? ""
  const attrs = Object.entries({ ...node.attrs, style: styleText(node.style) })
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => (value === "" ? ` ${name.toLowerCase()}` : ` ${name.toLowerCase()}="${escaped(value!)}"`))
    .join("")
  if (node.tag === "img") return `<img${attrs}>`
  return `<${node.tag}${attrs}>${(node.children ?? []).map((child) => facadeHtml(child, slots)).join("")}</${node.tag}>`
}

const SELECTOR = "[data-hamur-facade-source]"

/** html, browser: starts each facade of the document by its trigger, shows `loading` and `error` content, and replaces the placeholder with the player once loaded; the returned function ends them all. */
export function bindFacades(app: AppContext): () => void {
  const stops: (() => void)[] = []
  for (const root of document.querySelectorAll<HTMLElement>(SELECTOR)) {
    const source = JSON.parse(root.getAttribute("data-hamur-facade-source")!) as FacadeSource
    const trigger = checkFacadeTrigger(
      "facade",
      root.getAttribute("data-hamur-facade-trigger") ?? undefined,
    ) as FacadeTriggerName
    stops.push(bindFacade(app, root, facadeModel(source), trigger))
  }
  return () => {
    for (const stop of stops) stop()
  }
}

function bindFacade(app: AppContext, root: HTMLElement, model: FacadeModel, trigger: FacadeTriggerName): () => void {
  const handle = elementTrigger(facadeEvents(trigger), () => root)
  const prepared = prepareEntry(app, model.entry, model.input, { trigger: handle.promise })
  const { instance } = scriptOf(app, prepared.input, prepared.options)
  const show = (name: "loading" | "error", on: boolean) => {
    const element = root.querySelector<HTMLElement>(`[data-hamur-facade-${name}]`)
    if (element) element.style.display = on ? "flex" : "none"
  }
  const autoplay = instance.status.get() !== "loaded" && wantsAutoplay(trigger)
  let unmount: (() => void) | undefined
  const apply = (status: string) => {
    if (status === "loading") root.setAttribute("aria-busy", "true")
    else root.removeAttribute("aria-busy")
    show("loading", status === "loading")
    show("error", status === "error")
    if (status !== "loaded" || unmount) return
    const slot = document.createElement("div")
    slot.setAttribute("data-hamur-facade-player", "")
    Object.assign(slot.style, playerStyle)
    if (model.bubble) root.style.display = "none"
    root.replaceChildren(slot)
    unmount = model.mount(slot, () => instance.load(), autoplay)
  }
  instance.start(handle.promise)
  const stop = handle.arm()
  const off = instance.status.subscribe(apply)
  apply(instance.status.get())
  return () => {
    off()
    stop()
    unmount?.()
  }
}

/** The page view GA4 takes (`event`, `page_view`) after a client navigation; the first one is `config`'s. */
export function googleAnalyticsPageView({ title, path }: ScriptPage): void {
  gtagOf(window)("event", "page_view", { page_title: title, page_path: path, page_location: location.href })
}

/** The same as a dataLayer event, which a GTM container's trigger on `page_view` reads. */
export function googleTagManagerPageView({ title, path }: ScriptPage): void {
  const page = window as unknown as { dataLayer?: unknown[] }
  ;(page.dataLayer ??= []).push({
    event: "page_view",
    page_title: title,
    page_path: path,
    page_location: location.href,
  })
}
