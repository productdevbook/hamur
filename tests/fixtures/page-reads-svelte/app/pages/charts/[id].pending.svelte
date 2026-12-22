<script lang="ts">
  import { useHead, useMatches } from "@hamur/adapter-svelte"

  const matches = useMatches()
  const title = $derived(matches.value.at(-1)?.data?.post.title)
  useHead(() => ({ title }))
</script>

<p>Drawing {title}</p>
