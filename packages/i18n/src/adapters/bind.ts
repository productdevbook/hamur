import type { AppContext } from "hamur/app"
import { readsRequestLocale } from "../runtime/locale.ts"
import type {
  CurrentLocale,
  I18nRich,
  I18nRouteLocation,
  I18nRuntime,
  HamurLocale,
  LocaleInfo,
  RichJoin,
  Translator,
} from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5836 } from "hamur/diagnostics/i18n/HAMUR_E5836"

export interface I18nRoute {
  path: string
  name?: string | null
  params: Record<string, string | string[]>
  query: Record<string, string | string[]>
  hash: string
}

export interface I18nFunctions<N> {
  /** `t.dynamic(key, args?)`: a run-time key, untyped. */
  t: Translator["t"] & { rich: I18nRich<N>; dynamic: Translator["dynamic"] }
  n: Translator["n"]
  d: Translator["d"]
  localePath(to: string | I18nRouteLocation): string
  switchLocalePath(code: HamurLocale): string
  absoluteLocalePath(to: string | I18nRouteLocation, code?: HamurLocale): string
  allLocalePaths(to: string | I18nRouteLocation): { code: string; language: string; url: string }[]
  routeBaseName(name: string): string
}

const known = new WeakMap<I18nRuntime, Map<string, CurrentLocale>>()

/** The locale of the page at `path`; under `no_prefix` and with domains the path holds none, so it is `app.i18n.locale`. */
export function localeAt(i18n: I18nRuntime, path: string): LocaleInfo {
  return readsRequestLocale(i18n) ? i18n.locale : i18n.localeOf(path)
}

const setListeners = new WeakMap<I18nRuntime, Set<() => void>>()

/** For libraries that hold the locale in a reactive holder: runs `listener` after every `setLocale` of `i18n` settles. */
export function onSetLocale(i18n: I18nRuntime, listener: () => void): void {
  let listeners = setListeners.get(i18n)
  if (!listeners) {
    const created = new Set<() => void>()
    setListeners.set(i18n, (listeners = created))
    const original = i18n.setLocale
    i18n.setLocale = async (code) => {
      await original.call(i18n, code)
      for (const run of [...created]) run()
    }
  }
  listeners.add(listener)
}

export function currentLocale(i18n: I18nRuntime, path: string): CurrentLocale {
  const info = localeAt(i18n, path)
  let byCode = known.get(i18n)
  if (!byCode) known.set(i18n, (byCode = new Map()))
  let current = byCode.get(info.code)
  if (!current) byCode.set(info.code, (current = { ...info, locales: i18n.locales }))
  return current
}

export function i18nOf(app: AppContext): I18nRuntime {
  const i18n = (app as { i18n?: I18nRuntime }).i18n
  if (!i18n) throw new DiagnosticError(HAMUR_E5836, {})
  return i18n
}

export function bindFunctions<N>(
  read: () => { i18n: I18nRuntime; route: I18nRoute },
  join: RichJoin<N>,
): I18nFunctions<N> {
  const translator = () => {
    const { i18n, route } = read()
    return i18n.translator(localeAt(i18n, route.path).code)
  }
  return {
    t: Object.assign(
      ((key: string, ...args: unknown[]) =>
        (translator().t as (key: string, ...args: unknown[]) => string)(key, ...args)) as Translator["t"],
      {
        rich: bindRich(read, join),
        dynamic: (key: string, args?: Record<string, unknown>) => translator().dynamic(key, args),
      },
    ),
    n: (value, options) => translator().n(value, options),
    d: (value, options) => translator().d(value, options),
    localePath(to) {
      const { i18n, route } = read()
      return i18n.localePath(to, localeAt(i18n, route.path).code)
    },
    switchLocalePath(code) {
      const { i18n, route } = read()
      const { path, name, params, query, hash } = route
      return i18n.switchLocalePath({ path, name, params, query, hash }, code)
    },
    absoluteLocalePath(to, code) {
      const { i18n, route } = read()
      return i18n.absoluteLocalePath(to, code ?? localeAt(i18n, route.path).code)
    },
    allLocalePaths: (to) => read().i18n.allLocalePaths(to),
    routeBaseName: (name) => read().i18n.routeBaseName(name),
  }
}

/** `t.rich` of an adapter, reading the page locale like `t` does; `join` makes the adapter's node type. */
export function bindRich<N>(read: () => { i18n: I18nRuntime; route: I18nRoute }, join: RichJoin<N>): I18nRich<N> {
  return (key, args, handlers) => {
    const { i18n, route } = read()
    return i18n.translator(localeAt(i18n, route.path).code).rich(key, args, handlers, join)
  }
}

interface Bound<N> {
  functions: I18nFunctions<N>
  route: I18nRoute
}

// One adapter's join fixes N for every entry of an app.
const bound = new WeakMap<object, Map<string, Bound<any>>>()

/** For libraries whose entry may not import a hook: one object per app and locale code, reading the route of the latest render. */
export function sharedFunctions<N>(
  app: AppContext,
  i18n: I18nRuntime,
  route: I18nRoute,
  join: RichJoin<N>,
): I18nFunctions<N> {
  let byCode = bound.get(app)
  if (!byCode) bound.set(app, (byCode = new Map()))
  const code = localeAt(i18n, route.path).code
  let entry = byCode.get(code)
  if (!entry) {
    const created: Bound<N> = { route, functions: undefined as never }
    created.functions = bindFunctions(() => ({ i18n, route: created.route }), join)
    byCode.set(code, (entry = created))
  }
  entry.route = route
  return entry.functions
}
