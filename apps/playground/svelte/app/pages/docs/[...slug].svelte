<script lang="ts">
  import { ContentRenderer, useContentPage } from "@hamur/content/svelte"

  const content = useContentPage("docs")
</script>

<main>
  {#if content.page}
    <ContentRenderer value={content.page} />
  {/if}
</main>
