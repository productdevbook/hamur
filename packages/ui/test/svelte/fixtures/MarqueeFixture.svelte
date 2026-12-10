<script lang="ts">
  import {
    Marquee,
    MarqueeContent,
    MarqueePlayControl,
    MarqueeViewport,
  } from '../../../svelte/marquee'

  let { label, items }: { label: string; items: string[] } = $props()
</script>

<Marquee class="mt-7" aria-label={label}>
  <MarqueePlayControl />
  <MarqueeViewport>
    <MarqueeContent>
      {#each items as item (item)}
        <span>{item}</span>
      {/each}
    </MarqueeContent>
  </MarqueeViewport>
</Marquee>
