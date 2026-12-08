import {
  type FunctionComponent,
  type NoSerialize,
  component$,
  jsx,
  noSerialize,
  useContext,
  useSignal,
  useVisibleTask$,
} from "@qwik.dev/core"
import { HAMUR_CLIENT_ONLY } from "./context.ts"

export type Load = () => Promise<{ default: unknown }>

/**
 * A client-only component's chunk, imported once the document is ready, whatever is on screen; `ClientOnly`'s `fallback` shows
 * meanwhile. A part the browser created has its `load`; one the server wrote has only the component's `name`, which the
 * registry of the build's client-only components answers with the loader.
 */
export const ClientPart = component$(
  (props: { name?: string; load?: NoSerialize<Load>; args: Record<string, unknown> }) => {
    const scope = useContext(HAMUR_CLIENT_ONLY, null)
    const loaded = useSignal<NoSerialize<{ component: unknown }>>()
    useVisibleTask$(
      async () => {
        const load = props.load ?? (await import("@hamur/adapter-qwik/client-components")).default[props.name!]!
        const module = await load()
        loaded.value = noSerialize({ component: module.default })
      },
      { strategy: "document-ready" },
    )
    const part = loaded.value
    return part
      ? jsx(part.component as FunctionComponent<Record<string, unknown>>, props.args)
      : (scope?.fallback ?? null)
  },
)
