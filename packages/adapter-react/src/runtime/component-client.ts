import { createElement, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react"
import {
  fetchServerComponent,
  serverComponentAttributes,
  serverComponentProps,
  takeServerHTML,
  wholeApp,
} from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import type { HeadEntry } from "hamur/app"
import { AppContextContext } from "../contexts.ts"

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): (props: Record<string, unknown>) => ReactNode {
  function ServerComponent(props: Record<string, unknown>): ReactNode {
    const app = wholeApp(useContext(AppContextContext))!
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
    return createElement("hamur-component", {
      name,
      uid,
      ...serverComponentAttributes(name),
      suppressHydrationWarning: true,
      dangerouslySetInnerHTML: { __html: shown.view.html as string },
    })
  }
  ServerComponent.displayName = `${name}.server`
  return ServerComponent
}

export { clientComponent } from "../client-component.ts"
