<script lang="ts">
  import {
    Marquee,
    MarqueeContent,
    MarqueePlayControl,
    MarqueeViewport,
  } from '#lib/components/ui/marquee/index.js'

  const headlines = ['Release 2.4 is out', 'New docs search', 'Dark mode for charts', 'Faster builds']
</script>

<Marquee aria-label="Latest news" class="w-full max-w-md">
  <MarqueePlayControl />
  <MarqueeViewport>
    <MarqueeContent>
      {#each headlines as headline (headline)}
        <a href="#" class="text-sm whitespace-nowrap">{headline}</a>
      {/each}
    </MarqueeContent>
  </MarqueeViewport>
</Marquee>
