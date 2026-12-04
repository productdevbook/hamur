<script lang="ts">
  import { useHead } from "@hamur/adapter-svelte"

  useHead({
    title: "Head",
    titleTemplate: "%s · Conformance",
    meta: [{ name: "description", content: "Conformance head" }],
    htmlAttrs: { lang: "tr" },
  })
</script>

<main>
  <h1>Head</h1>
</main>
