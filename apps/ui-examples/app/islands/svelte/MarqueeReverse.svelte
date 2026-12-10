<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Marquee } from '@hamur/ui-svelte/marquee'

  const departures = ['Lisbon 10:20', 'Oslo 10:45', 'Rome 11:05', 'Vienna 11:30', 'Dublin 11:50']
  let reverse = $state(false)
</script>

{#snippet list({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <ul {...props}>{@render children?.()}</ul>
{/snippet}

<div class="stack">
  <Marquee.Root
    class="marquee"
    aria-label="Departures"
    {reverse}
    style="width: 340px; max-width: 100%"
  >
    <Marquee.PlayControl class="button button-square marquee-control">
      <svg class="marquee-icon-pause" width="16" height="16" viewBox="0 0 24 24">
        <rect width="4" height="16" x="14" y="4" rx="1" />
        <rect width="4" height="16" x="6" y="4" rx="1" />
      </svg>
      <svg class="marquee-icon-play" width="16" height="16" viewBox="0 0 24 24">
        <polygon points="6 3 20 12 6 21 6 3" />
      </svg>
    </Marquee.PlayControl>
    <Marquee.Viewport class="marquee-viewport">
      <Marquee.Content class="marquee-content" render={list}>
        {#each departures as departure (departure)}
          <li class="marquee-departure">{departure}</li>
        {/each}
      </Marquee.Content>
    </Marquee.Viewport>
  </Marquee.Root>
  <button
    type="button"
    class="button marquee-reverse"
    aria-pressed={reverse}
    onclick={() => (reverse = !reverse)}
  >
    Reverse
  </button>
</div>
