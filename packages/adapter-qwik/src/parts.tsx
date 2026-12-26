import {
  type JSXOutput,
  type PropsOf,
  type Signal,
  Slot,
  component$,
  useContextProvider,
  useServerData,
  useSignal,
  useStore,
  useVisibleTask$,
} from "@qwik.dev/core"
import { isDev } from "@qwik.dev/core/build"
import { TIME_PROPS, timeAttributes, timeView, watchTime } from "hamur/adapter"
import type { TimeInput } from "hamur/adapter"
import { clientContext } from "./client-context.ts"
import { HAMUR_CLIENT_ONLY } from "./context.ts"
import { type Context, contextOf, useRoute } from "./routing.tsx"

export { useId } from "@qwik.dev/core"

/** Renders `fallback` on the server and until the browser ran a visible task, then its content. */
export const ClientOnly = component$((props: { fallback?: JSXOutput }) => {
  const ready = useSignal(false)
  const scope = useStore<{ fallback: JSXOutput }>({ fallback: props.fallback ?? null }, { deep: false })
  scope.fallback = props.fallback ?? null
  useContextProvider(HAMUR_CLIENT_ONLY, scope)
  useVisibleTask$(() => {
    ready.value = true
  })
  return ready.value ? <Slot /> : (props.fallback ?? null)
})

/** Its content under `hamur dev`, else `fallback`. */
export const DevOnly = component$((props: { fallback?: JSXOutput }) => (isDev ? <Slot /> : (props.fallback ?? null)))

/** `true` once the browser ran a visible task of the component: false on the server and in the markup the server wrote. */
export function useHydrated(): Readonly<Signal<boolean>> {
  const hydrated = useSignal(false)
  useVisibleTask$(
    () => {
      hydrated.value = true
    },
    { strategy: "document-ready" },
  )
  return hydrated
}

export type TimeProps = TimeInput & Omit<PropsOf<"time">, "dateTime" | keyof TimeInput>

/** A `<time>` with the date written in the request's locale; a `relative` one counts on in the browser. */
export const Time = component$((props: TimeProps) => {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  const route = useRoute()
  const now = useSignal<number>()
  const input = Object.fromEntries(TIME_PROPS.map((name) => [name, props[name]])) as unknown as TimeInput
  const view = timeView(ctx.app, route.path, input, now.value)
  const rate = useSignal(view.interval)
  rate.value = view.interval
  useVisibleTask$(({ cleanup, track }) => {
    const interval = track(() => rate.value)
    if (interval !== undefined)
      cleanup(
        watchTime(interval, (at) => {
          now.value = at
        }),
      )
  })
  return (
    <time
      {...(timeAttributes({ ...props }) as PropsOf<"time">)}
      dateTime={view.iso}
      data-locale={view.locale}
      data-time-zone={view.timeZone}
    >
      {view.text}
    </time>
  )
})
