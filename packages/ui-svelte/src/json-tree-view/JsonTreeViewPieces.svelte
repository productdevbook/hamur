<script lang="ts">
  import type { JsonTreeViewTextPiece } from '@hamur/ui-dom'

  let { pieces }: { pieces: readonly JsonTreeViewTextPiece[] } = $props()
</script>

{#each pieces as piece, index (index)}{#if piece.match}<mark>{piece.text}</mark>{:else}{piece.text}{/if}{/each}
