<script lang="ts">
  import type { FormNode } from "../form.ts"

  let { list }: { list: FormNode[] } = $props()
</script>

{#snippet nodes(
  list: FormNode[],
)}{#each list as one}{#if typeof one === "string"}{one}{:else if one[0] === "input"}<input
        {...one[1]}
      />{:else if one[0] === "br"}<br />{:else}<svelte:element this={one[0]} {...one[1]}
        >{@render nodes(one.slice(2) as FormNode[])}</svelte:element
      >{/if}{/each}{/snippet}{@render nodes(list)}
