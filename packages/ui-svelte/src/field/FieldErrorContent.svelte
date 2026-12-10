<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useFieldErrorMessage } from './fieldParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const error = useFieldErrorMessage()
</script>

{#if children}
  {@render children()}
{:else if Array.isArray(error.value)}
  {#if error.value.length > 1}
    <ul>
      {#each error.value as item (item)}
        <li>{item}</li>
      {/each}
    </ul>
  {:else}
    {error.value[0]}
  {/if}
{:else}
  {error.value}
{/if}
