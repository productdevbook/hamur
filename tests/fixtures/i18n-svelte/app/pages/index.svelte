<script lang="ts">
  import { useI18n, type SvelteRich } from "@hamur/i18n/svelte"
  import { countRender } from "../count.ts"

  const { t, d } = useI18n()
  countRender()
</script>

{#snippet rich(parts: SvelteRich)}{#each parts as part}{#if typeof part === "string"}{part}{:else}<b
        >{@render rich(part.children)}</b
      >{/if}{/each}{/snippet}

<main>
  <h1>{t("home.title")}</h1>
  <p>{t("date.label")}: {d(Date.UTC(2026, 0, 2, 23, 30), { dateStyle: "medium", timeStyle: "short" })}</p>
  <p>{@render rich(t.rich("home.bold", { name: "Ada" }, { b: (chunks) => [{ tag: "b", children: chunks }] }))}</p>
</main>
