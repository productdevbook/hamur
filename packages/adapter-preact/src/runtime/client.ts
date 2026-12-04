import { h, hydrate as hydrateInto, render } from "preact"
import type { ComponentChild } from "preact"
import { useContext, useEffect, useId, useRef, useState } from "preact/hooks"
import { setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import { fetchServerComponent, serverComponentAttributes, serverComponentProps, takeServerHTML } from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import type { HeadEntry } from "hamur/app"
import { clientFallbackIds } from "../client-fallback.ts"
import { AppContextContext, RootBoundary, buildElement } from "../context.ts"
import { devHydration } from "./hydration.ts"

export { installKeepAlive } from "../context.ts"

let container: Element | undefined
let starting: Promise<void> | undefined

export const hydrationCanBeAborted = true

function element(ctx: ClientContext) {
  return h(RootBoundary, { app: ctx.app, children: buildElement(ctx) })
}

export async function hydrate(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  container = ctx.root
  for (const id of Array.isArray(ctx.payload.clientFallback) ? ctx.payload.clientFallback : [])
    clientFallbackIds.add(String(id))
  const watch = devHydration.watch?.(container)
  hydrateInto(element(ctx), container)
  watch?.done()
}

export async function mount(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  container = ctx.root
  render(element(ctx), container)
}

export function update(ctx: ClientContext): void | Promise<void> {
  if (!container && starting) return starting.then(() => update(ctx))
  if (!container) throw new Error("update() called before hydrate() or mount()")
  render(element(ctx), container)
}

export { clientComponent } from "../client-component.ts"

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): (props: Record<string, unknown>) => ComponentChild {
  function ServerComponent(props: Record<string, unknown>): ComponentChild {
    const app = useContext(AppContextContext)!
    const uid = useId()
    const text = serverComponentProps(name, props, props.children !== undefined)
    const [shown, setShown] = useState<{ text?: string; view: ServerComponentView; error?: unknown }>(() => {
      const html = takeServerHTML(app, uid, name)
      return html === undefined ? { view: { html: "" } } : { text, view: { html } }
    })
    const head = useRef<HeadEntry | undefined>(undefined)
    useEffect(() => () => head.current?.dispose(), [])
    useEffect(() => {
      if (shown.text === text) return
      const controller = new AbortController()
      fetchServerComponent(app, name, text, controller.signal)
        .then((view) => {
          if (controller.signal.aborted) return
          head.current?.dispose()
          head.current = view.head ? app.head.push(view.head) : undefined
          setShown({ text, view })
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) setShown((last) => ({ ...last, error }))
        })
      return () => controller.abort()
    }, [text])
    if (shown.error !== undefined) throw shown.error
    return h("hamur-component", {
      name,
      uid,
      ...serverComponentAttributes(name),
      dangerouslySetInnerHTML: { __html: shown.view.html as string },
    })
  }
  ServerComponent.displayName = `${name}.server`
  return ServerComponent
}
