<script lang="ts">
  import { getContext, onDestroy } from "svelte"
  import {
    fetchServerComponent,
    headOf,
    serverComponentAttributes,
    serverComponentProps,
    setServerHTML,
    takeServerHTML,
  } from "hamur/adapter"
  import type { ServerComponentView } from "hamur/adapter"
  import type { HeadEntry } from "hamur/app"
  import { APP_KEY } from "./contexts.ts"
  import type { AppState } from "./contexts.ts"
  import type { Source } from "./store.ts"

  let { server, children, ...rest }: { server: { name: string }; children?: unknown } & Record<string, unknown> =
    $props()
  const uid = $props.id()
  const { name } = server
  const app = getContext<Source<AppState>>(APP_KEY).get().app
  const text = $derived(serverComponentProps(name, rest, children !== undefined && !name.startsWith("page:")))
  const taken = takeServerHTML(app, uid, name)
  let html = $state.raw<ServerComponentView["html"]>(taken ?? "")
  let failed = $state.raw<{ error: unknown }>()
  let requested = taken === undefined ? undefined : text
  let applied: string | undefined
  let head: HeadEntry | undefined

  $effect(() => {
    const current = text
    if (current === requested) return
    const controller = new AbortController()
    fetchServerComponent(app, name, current, controller.signal).then(
      (view) => {
        if (controller.signal.aborted) return
        head?.dispose()
        head = view.head ? headOf(app).push(view.head) : undefined
        requested = current
        html = view.html
      },
      (error: unknown) => {
        if (!controller.signal.aborted) failed = { error }
      },
    )
    return () => controller.abort()
  })

  $effect(() => {
    if (failed) throw failed.error
  })

  onDestroy(() => head?.dispose())

  // The element has no children of its own, so hydration leaves the server's nodes as they are; a new element has none to keep.
  function show(node: HTMLElement): void {
    const next = html
    if (applied === undefined && taken !== undefined && node.hasChildNodes()) applied = String(next)
    if (applied === String(next)) return
    applied = String(next)
    setServerHTML(node, next)
  }
</script>

<hamur-component {name} {uid} {...serverComponentAttributes(name)} {@attach show}></hamur-component>
