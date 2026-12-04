<script lang="ts">
  import { onMount } from "svelte"

  let node: HTMLParagraphElement
  onMount(() => {
    document.body.appendChild(node)
    return () => node.remove()
  })
</script>

<p id="p" bind:this={node}>portaled</p>
