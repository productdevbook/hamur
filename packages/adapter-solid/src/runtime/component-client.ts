import {
  createComponent,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  omit,
  onCleanup,
  useContext,
} from "solid-js"
import type { Component } from "solid-js"
import { dynamic } from "@solidjs/web"
import type { JSX } from "@solidjs/web"
import {
  fetchServerComponent,
  headOf,
  serverComponentAttributes,
  serverComponentProps,
  takeServerHTML,
} from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import type { HeadEntry } from "hamur/app"
import { AppContext } from "../contexts.ts"

const ServerComponentElement = dynamic(() => "hamur-component", { static: true }) as Component<Record<string, unknown>>

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): Component<Record<string, unknown>> {
  return (props) => {
    const app = useContext(AppContext)!().app
    const uid = createUniqueId()
    const text = createMemo(() =>
      serverComponentProps(name, { ...omit(props, "children") }, props.children !== undefined),
    )
    const taken = takeServerHTML(app, uid, name)
    const [view, setView] = createSignal<ServerComponentView["html"]>(taken ?? "")
    const [failed, setFailed] = createSignal<{ error: unknown }>()
    let requested: string | undefined = taken === undefined ? undefined : ""
    let head: HeadEntry | undefined
    onCleanup(() => head?.dispose())
    createEffect(text, (current) => {
      if (requested === "") requested = current
      if (current === requested) return
      const controller = new AbortController()
      fetchServerComponent(app, name, current, controller.signal).then(
        (next) => {
          if (controller.signal.aborted) return
          head?.dispose()
          head = next.head ? headOf(app).push(next.head) : undefined
          requested = current
          setView(() => next.html)
        },
        (error: unknown) => {
          if (!controller.signal.aborted) setFailed({ error })
        },
      )
      return () => controller.abort()
    })
    return createMemo(() => {
      const thrown = failed()
      if (thrown) throw thrown.error
      return createComponent(ServerComponentElement, {
        name,
        uid,
        ...serverComponentAttributes(name),
        get innerHTML() {
          return view()
        },
      })
    }) as unknown as JSX.Element
  }
}

export { clientComponent } from "../client-component.ts"
