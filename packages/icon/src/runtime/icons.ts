import type { AppContext, HeadInput } from "hamur/app"
import { runtimeConfigOf } from "hamur/adapter"
import { normalizeName } from "../name.ts"
import {
  iconStyle,
  iconView,
  payloadIcon,
  resolveIcon,
  validSize,
  type IconData,
  type IconView,
  type IconViewInput,
} from "../render.ts"
import type { IconDefaults, IconifyJSON, IconPayload, IconRuntimeOptions } from "../types.ts"
import type { Remote } from "./remote.ts"

/** The icon server bundle as the server app plugin read it, by prefix; empty in the browser. */
const serverCollections = new Map<string, IconifyJSON>()

export function addServerCollection(prefix: string, collection: IconifyJSON): void {
  serverCollections.set(prefix, collection)
}

export const getServerCollection = (prefix: string): IconifyJSON | undefined => serverCollections.get(prefix)

/** `head` is the whole `<style>` text of the app's CSS-mode icons once this one is recorded. */
export type IconRenderView = IconView & {
  head?: string
  /** Set while the icon is being fetched; settles when the answer is cached. */ pending?: Promise<void>
}

export interface Icons {
  /** `config` is `runtimeConfig.public.icon`: its `aliases` rename `input.name`, its `size`, `class` and `mode` fill what `input` leaves out. */
  view(app: AppContext, input: IconViewInput, config?: IconDefaults): IconRenderView
  /** Calls `listener` after a fetch answered; the returned function stops it. Nothing is fetched on the server. */
  subscribe(listener: () => void): () => void
  /** Changes with every answer, so a subscriber that started after a render can tell it missed one. */
  version(): number
}

/**
 * The server render reads the icon server bundle and puts each icon it drew into `app.modulePayload.icon`, which the
 * browser reads back, so the hydration draws the same markup with no request. An icon the client bundle holds is left out
 * of it, since the browser has it already. CSS-mode rules are recorded per app by class.
 */
export function createIcons(
  options: IconRuntimeOptions,
  warn: ((message: string) => void) | undefined = import.meta.dev || import.meta.hot
    ? (message) => console.warn(message)
    : undefined,
  collections: Map<string, IconifyJSON> = serverCollections,
  client: IconPayload = {},
  remote?: Remote,
): Icons {
  const warned = new Set<string>()
  const once = (message: string) => {
    if (!warn || warned.has(message)) return
    warned.add(message)
    warn(message)
  }
  const recorders = new WeakMap<AppContext, Map<string, string>>()
  const sent = (app: AppContext) => app.modulePayload.icon as IconPayload | undefined

  const bundled = (prefix: string, name: string) =>
    client[prefix] !== undefined && Object.hasOwn(client[prefix].icons, name)

  function find(app: AppContext, prefix: string, name: string): IconData | undefined {
    const collection = collections.get(prefix)
    const data = collection && resolveIcon(collection, name)
    if (data) {
      if (!bundled(prefix, name)) {
        const payload = (app.modulePayload.icon ??= {}) as IconPayload
        ;(payload[prefix] ??= { icons: {} }).icons[name] = payloadIcon(data)
      }
      return data
    }
    const fetched = remote?.lookup(prefix, name)
    for (const icons of [
      sent(app)?.[prefix]?.icons,
      client[prefix]?.icons,
      fetched ? { [name]: fetched } : undefined,
    ]) {
      const found = icons && resolveIcon({ prefix, icons }, name)
      if (found) return found
    }
    return undefined
  }

  return {
    view(app, given, config) {
      const aliased =
        config?.aliases && Object.hasOwn(config.aliases, given.name) && typeof config.aliases[given.name] === "string"
          ? config.aliases[given.name]!
          : given.name
      const input: IconViewInput = {
        ...given,
        name: aliased,
        size: given.size ?? config?.size,
        mode: given.mode ?? config?.mode,
        class: given.class || config?.class || undefined,
        customize: given.customize,
      }
      const name = normalizeName(input.name, options.prefixes, options.cssSelectorPrefix)
      const data = name && find(app, name.prefix, name.name)
      const pending =
        name && !data ? remote?.request(name.prefix, name.name, runtimeConfigOf(app).app.baseURL) : undefined
      if (!name)
        once(
          `[icon] Icon name ${JSON.stringify(input.name)} is not "prefix:name" or "i-prefix-name"; import a component, or put the SVG in a custom collection`,
        )
      else if (!data && !pending) {
        const known =
          options.prefixes.includes(name.prefix) ||
          collections.has(name.prefix) ||
          sent(app)?.[name.prefix] !== undefined ||
          client[name.prefix] !== undefined
        if (options.provider === "none" && !collections.has(name.prefix))
          once(
            `[icon] icon.provider is "none": "${name.prefix}:${name.name}" is not in the payload or the client bundle`,
          )
        else if (known) once(`[icon] icon "${name.prefix}:${name.name}" not found`)
        else if (options.provider !== "iconify")
          once(
            `[icon] collection "${name.prefix}" is not installed; add @iconify-json/${name.prefix}, or set icon.provider "iconify"`,
          )
        else if (remote) once(`[icon] icon "${name.prefix}:${name.name}" not found`)
      }
      if (input.size !== undefined && !validSize(input.size))
        once(`[icon] Icon size ${JSON.stringify(input.size)} is not a number or a CSS length; 1em is used`)
      const drawn = iconView(input, name, data || undefined, options)
      const view: IconRenderView = pending ? { ...drawn, pending } : drawn
      if (view.mode !== "css" || !view.rule) return view
      let rules = recorders.get(app)
      if (!rules) recorders.set(app, (rules = new Map()))
      if (!rules.has(view.rule.className)) rules.set(view.rule.className, view.rule.text)
      return { ...view, head: iconStyle(rules.values(), options.cssLayer) }
    },
    subscribe: (listener) => remote?.subscribe(listener) ?? (() => {}),
    version: () => remote?.version() ?? 0,
  }
}

/** The app's CSS-mode rules as one `<style>`; a later push under the key holds a superset of an earlier one and replaces it. */
export function iconHead(view: IconRenderView): HeadInput {
  return view.head === undefined ? {} : { style: [{ key: "hamur-icons", innerHTML: view.head }] }
}
