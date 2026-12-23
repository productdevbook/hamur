<script lang="ts">
  import { Stories } from '@hamur/ui-svelte/stories'
  import { play } from './_play'

  const STORIES = [
    { title: 'Dusk at the harbor', text: 'The last ferry leaves at half past nine.', look: 'dusk' },
    { title: 'Trams of the old town', text: 'Line 28 climbs past the cathedral.', look: 'tram' },
    { title: 'Market morning', text: 'Stalls open at seven.', look: 'market' },
  ]
  let value = $state(0)
  let playing = $state(true)
  let note = $state('none yet')
</script>

<div class="stories-column">
  <Stories.Root
    class="stories"
    aria-label="Lisbon"
    count={STORIES.length}
    {value}
    {playing}
    onValueChange={(next, details) => {
      value = next
      note = details.reason
    }}
    onPlayingChange={(next) => (playing = next)}
    onComplete={() => (note = 'the end')}
    {...play('Root')}
  >
    <div class="stories-chrome">
      <Stories.Progress class="stories-progress" {...play('Progress')}>
        {#each STORIES as story, index (story.title)}
          <Stories.ProgressSegment class="stories-segment" {index} {...play('ProgressSegment')} />
        {/each}
      </Stories.Progress>
      <div class="stories-controls">
        <Stories.AutoplayControl class="stories-control" {...play('AutoplayControl')}>
          <svg class="stories-icon-play" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3l8 5-8 5z" />
          </svg>
          <svg class="stories-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3v10M11 3v10" />
          </svg>
        </Stories.AutoplayControl>
      </div>
    </div>
    <Stories.Viewport class="stories-view" {...play('Viewport')}>
      {#each STORIES as story, index (story.title)}
        <Stories.Item
          class="stories-slide stories-slide-{story.look}"
          {index}
          {...play('Item')}
        >
          <p class="stories-heading">{story.title}</p>
          <p class="stories-text">{story.text}</p>
        </Stories.Item>
      {/each}
    </Stories.Viewport>
    <Stories.Previous class="stories-zone stories-zone-back" {...play('Previous')} />
    <Stories.Next class="stories-zone stories-zone-forward" {...play('Next')} />
  </Stories.Root>
  <div class="stories-buttons">
    <button type="button" class="button" onclick={() => (value = 0)}>Start over</button>
    <button type="button" class="button" onclick={() => (playing = !playing)}>
      {playing ? 'Stop playing' : 'Resume'}
    </button>
  </div>
  <p class="stories-state">
    Story {value + 1} of 3 · {note}
  </p>
</div>
