<script lang="ts" module>
  import { documentComponents, documentFiles } from "hamur/adapter/documents"
  import list from "#hamur/markdown-components"

  const files = /* @__PURE__ */ documentFiles(list)
  const isServer = typeof document === "undefined"
</script>

<script lang="ts">
  import { getContext, type Component } from "svelte"
  import { APP_KEY, PENDING_ISLANDS_KEY, type AppState } from "./contexts.ts"
  import type { MarkdownRendererProps } from "./markdown.ts"
  import MarkdownTree from "./MarkdownTree.svelte"
  import type { Source } from "./store.ts"

  let { value, components, raw }: MarkdownRendererProps = $props()
  const app = getContext<Source<AppState> | undefined>(APP_KEY)?.get().app
  const pending = getContext<Promise<void>[] | undefined>(PENDING_ISLANDS_KEY)
  let loads = $state(0)
  let shown: { value: MarkdownRendererProps["value"]; components: Record<string, Component<any>> } | undefined
  const current = $derived.by(() => {
    void loads
    const found = documentComponents(app, value, files, components)
    if (!found.loading) shown = { value, components: found.components }
    else if (isServer) pending?.push(found.loading)
    else void found.loading.then(() => loads++)
    return shown
  })
</script>

{#if current}<MarkdownTree value={current.value} components={current.components} {raw} />{/if}
