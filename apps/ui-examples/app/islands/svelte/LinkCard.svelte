<script lang="ts">
  import type { Snippet } from 'svelte'
  import { LinkCard } from '@hamur/ui-svelte/link-card'
  import { play } from './_play'

  const CARDS = [
    {
      id: 'tides',
      title: 'Reading a tide table',
      text: 'Heights are measured from chart datum, so a low figure can still leave water over the bar.',
      author: 'Nermin Aydın',
      reads: [3, 5, 4, 7, 9],
    },
    {
      id: 'sourdough',
      title: 'A starter that survives a holiday',
      text: 'Feed it, chill it and leave it alone: ten days in the fridge do it no harm.',
      author: 'Jonas Weber',
      reads: [2, 2, 4, 5, 6],
    },
  ]

  let saved = $state<string[]>([])

  function toggle(id: string) {
    saved = saved.includes(id) ? saved.filter((other) => other !== id) : [...saved, id]
  }

  function stay(event: MouseEvent) {
    event.preventDefault()
  }
</script>

{#snippet item({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <li {...props}>{@render children?.()}</li>
{/snippet}

<ul class="link-card-list">
  {#each CARDS as card (card.id)}
    <LinkCard.Root class="link-card" render={item} {...play('Root')}>
      <span class="link-card-media" aria-hidden="true"></span>
      <h3 class="link-card-title">
        <LinkCard.Link class="link-card-link" href="#{card.id}" {...play('Link')}>
          {card.title}
        </LinkCard.Link>
      </h3>
      <p class="link-card-text">{card.text}</p>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <div
        class="link-card-chart"
        role="img"
        aria-label="Reads this week, rising"
        onclick={stay}
        onauxclick={stay}
      >
        {#each card.reads as value, day (day)}
          <span style:height="{value * 10}%"></span>
        {/each}
      </div>
      <div class="link-card-actions">
        <a class="link-card-author" href="#{card.id}-author">{card.author}</a>
        <button type="button" class="button" aria-pressed={saved.includes(card.id)} onclick={() => toggle(card.id)}>
          Save
        </button>
      </div>
    </LinkCard.Root>
  {/each}
</ul>
