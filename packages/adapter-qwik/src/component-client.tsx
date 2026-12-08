import {
  type FunctionComponent,
  type JSXOutput,
  type NoSerialize,
  component$,
  jsx,
  noSerialize,
  useConstant,
  useContext,
  useServerData,
  useSignal,
  useStore,
  useTask$,
  useVisibleTask$,
} from "@qwik.dev/core"
import { fetchServerComponent, serverComponentAttributes, serverComponentProps, takeServerHTML } from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import type { HeadEntry } from "hamur/app"
import { hasChildren } from "./children.ts"
import { clientContext, startedClientContext } from "./client-context.ts"
import { HAMUR_CLIENT_ONLY } from "./context.ts"
import { type Context, contextOf } from "./routing.tsx"
import { serverComponentUid } from "./server-uid.ts"

interface Shown {
  text?: string
  html: ServerComponentView["html"]
  error?: NoSerialize<{ value: unknown }>
}

/** The server HTML the page carried for the wrapper `uid` names, else the answer of the component's endpoint for the props text; never rendered by Qwik, so it never hydrates. */
const ServerPart = component$((props: { name: string; uid: string; text: string }) => {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  const uid = props.uid
  const head = useConstant((): { entry?: HeadEntry } => ({}))
  const shown = useStore<Shown>(
    () => {
      const html = takeServerHTML(ctx.app, uid, props.name)
      return html === undefined ? { html: "" } : { text: props.text, html }
    },
    { deep: false },
  )
  useTask$(async ({ track, cleanup }) => {
    const text = track(() => props.text)
    const client = startedClientContext()
    if (shown.text === text || !client) return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    try {
      const view = await fetchServerComponent(client.app, props.name, text, controller.signal)
      if (controller.signal.aborted) return
      head.entry?.dispose()
      head.entry = view.head ? client.app.head.push(view.head) : undefined
      shown.html = view.html
      shown.text = text
    } catch (error) {
      if (!controller.signal.aborted) shown.error = noSerialize({ value: error })
    }
  })
  useTask$(({ cleanup }) => cleanup(() => head.entry?.dispose()))
  if (shown.error) throw shown.error.value
  return jsx("hamur-component", {
    name: props.name,
    uid,
    ...serverComponentAttributes(props.name),
    dangerouslySetInnerHTML: shown.html as string,
  })
})

/**
 * The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. Its `uid` is
 * the server's, from the props text, so a parent that renders again with the same props keeps the HTML its wrapper carried.
 */
export function serverComponent(name: string): (props: Record<string, unknown>) => JSXOutput {
  function ServerComponent(props: Record<string, unknown>): JSXOutput {
    const text = serverComponentProps(name, props, hasChildren(props.children))
    return jsx(ServerPart, { name, uid: serverComponentUid(name, text), text })
  }
  return ServerComponent
}

type Load = () => Promise<{ default: unknown }>

/** The client-only component's chunk, imported once the wrapper is on screen; `ClientOnly`'s `fallback` shows meanwhile. */
const ClientPart = component$((props: { load: NoSerialize<Load>; args: Record<string, unknown> }) => {
  const scope = useContext(HAMUR_CLIENT_ONLY, null)
  const loaded = useSignal<NoSerialize<{ component: unknown }>>()
  useVisibleTask$(
    async () => {
      const module = await props.load!()
      loaded.value = noSerialize({ component: module.default })
    },
    { strategy: "document-ready" },
  )
  const part = loaded.value
  return part
    ? jsx(part.component as FunctionComponent<Record<string, unknown>>, props.args)
    : (scope?.fallback ?? null)
})

/** The client side of a client-only component: nothing until it is on screen, then the file's chunk. */
export function clientComponent(load: Load): (props: Record<string, unknown>) => JSXOutput {
  const loader = noSerialize(load)
  return function ClientComponent(props) {
    return jsx(ClientPart, { load: loader, args: props })
  }
}
