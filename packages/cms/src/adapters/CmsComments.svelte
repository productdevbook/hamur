<script lang="ts">
  import { commentsNode, type CmsCommentsProps } from "../comments.ts"
  import CmsNodes from "./CmsNodes.svelte"

  let { comments }: CmsCommentsProps = $props()
  const node = $derived(commentsNode({ comments }))
</script>

{#if node}<CmsNodes list={[node]} />{/if}
