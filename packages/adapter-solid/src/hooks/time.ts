import { createComponent, createEffect, createMemo, createSignal, merge, omit } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { TimeInput } from "hamur/adapter"
import { TIME_PROPS, timeView, watchTime } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"
import { element } from "./shared.ts"
import { useRoute } from "./route.ts"

const TimeElement = element("time")

export type TimeProps = TimeInput & Omit<JSX.HTMLAttributes<HTMLTimeElement>, keyof TimeInput>

export function Time(props: TimeProps): JSX.Element {
  const rest = omit(props, ...TIME_PROPS)
  const app = useHeldApp()
  const route = useRoute()
  const [now, setNow] = createSignal<number>()
  const view = createMemo(() =>
    timeView(
      app,
      route().path,
      Object.fromEntries(TIME_PROPS.map((name) => [name, props[name]])) as unknown as TimeInput,
      now(),
    ),
  )
  createEffect(
    () => view().interval,
    (every) => (every === undefined ? undefined : watchTime(every, setNow)),
  )
  return createComponent(
    TimeElement,
    merge(rest, {
      get datetime() {
        return view().iso
      },
      get "data-locale"() {
        return view().locale
      },
      get "data-time-zone"() {
        return view().timeZone
      },
      get children() {
        return view().text
      },
    }),
  )
}
