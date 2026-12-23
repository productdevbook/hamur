<script lang="ts">
  import type { RollingNumberPlace } from '@hamur/ui-core'
  import RollingNumberPart from './RollingNumberPart.svelte'

  let { place }: { place: RollingNumberPlace } = $props()
</script>

{#if place.kind === 'text'}<RollingNumberPart name="text" props={{ place }}>{place.text}</RollingNumberPart>{:else}<RollingNumberPart name="digit" props={{ place }}>{#each place.glyphs as glyph (glyph.id)}<RollingNumberPart name="glyph" props={{ glyph }}>{glyph.text}</RollingNumberPart>{/each}</RollingNumberPart>{/if}
