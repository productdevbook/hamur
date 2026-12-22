import {
  type JSXOutput,
  type NoSerialize,
  component$,
  jsx,
  noSerialize,
  useComputed$,
  useId,
  useServerData,
} from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import {
  connectIslands,
  ISLAND_ELEMENT,
  islandAttributes,
  renderIsland,
  type IslandComponent,
  type IslandOn,
} from "hamur/adapter"
import { clientContext } from "./client-context.ts"
import { type Context, contextOf } from "./routing.tsx"

export interface IslandProps {
  /** An island of another library (`#app/islands/<library>/<name>`). */
  component: IslandComponent
  props?: Record<string, unknown>
  /** The island directive: when the island hydrates, `"only"` to mount it in the browser alone, or a directive a module adds; default `"load"`. */
  on?: IslandOn
}

interface ElementProps {
  component: string
  library: string
  on: string
  text: string
  /** What the server renders; the page does not carry it, and in the browser the element's own attributes name the island. */
  source?: NoSerialize<IslandProps>
}

/**
 * The island's element. The server writes the island's HTML with `q:container="html"`, so Qwik never resumes into it. New props
 * change the `props` attribute through a signal: another render of the component would write the server's HTML again.
 */
const IslandElement = component$((props: ElementProps) => {
  const id = useId()
  const text = useComputed$(() => props.text)
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  const key = `${props.component} ${props.on}`
  if (!isServer) {
    connectIslands(ctx.app)
    return jsx(ISLAND_ELEMENT, { component: props.component, library: props.library, on: props.on, props: text }, key)
  }
  const { component, props: given, on } = props.source!
  const { attributes, html } = renderIsland(ctx.app, id, component, given, on)
  const element = (content?: string) =>
    jsx(
      ISLAND_ELEMENT,
      {
        ...attributes,
        props: text,
        ...(content ? { dangerouslySetInnerHTML: content } : { "q:container": "html" }),
      },
      key,
    )
  return html ? (html.then(element) as unknown as JSXOutput) : element()
})

/**
 * `component` rendered by its own library inside `<hamur-island>` and hydrated on its own in the browser, without Qwik. A plain
 * function, not a `component$`: Qwik would have to serialize `component`, which on the server is the island's code.
 */
export function Island(props: IslandProps): JSXOutput {
  const { component, props: given, on } = props
  const names = islandAttributes(component, given, on) as Record<"component" | "library" | "on" | "props", string>
  return jsx(IslandElement, {
    component: names.component,
    library: names.library,
    on: names.on,
    text: names.props,
    source: isServer ? noSerialize({ component, props: given, on }) : undefined,
  })
}
