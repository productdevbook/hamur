<script lang="ts">
  import { onMount, untrack } from "svelte"
  import { bindCallbacks } from "../runtime/script.ts"
  import type { ScriptProps } from "../types.ts"
  import { useCaller } from "./svelte-script.ts"

  let props: ScriptProps = $props()
  const { caller } = untrack(() => {
    const { trigger, onLoad, onReady, onError, ...input } = props
    return useCaller(input, { trigger })
  })
  onMount(() =>
    bindCallbacks(caller, {
      onLoad: (value) => props.onLoad?.(value),
      onReady: (value) => props.onReady?.(value),
      onError: (error) => props.onError?.(error),
    }),
  )
</script>
