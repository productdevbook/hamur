<script lang="ts">
  import { useI18n, type SvelteRich } from "../svelte.ts"

  const { t } = useI18n()
</script>

{#snippet rich(parts: SvelteRich)}{#each parts as part}{#if typeof part === "string"}{part}{:else}<b
        >{@render rich(part.children)}</b
      >{/if}{/each}{/snippet}

<p>{@render rich(t.rich("home.bold", { name: "Ada" }, { b: (chunks) => [{ tag: "b", children: chunks }] }))}</p>
