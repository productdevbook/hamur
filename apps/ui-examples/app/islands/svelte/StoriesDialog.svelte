<script lang="ts">
  import { untrack } from 'svelte'
  import { Dialog } from '@hamur/ui-svelte/dialog'
  import { Stories } from '@hamur/ui-svelte/stories'
  import { play } from './_play'

  const PEOPLE = [
    {
      name: 'Ana',
      stories: [
        { title: 'Dusk at the harbor', text: 'The last ferry leaves late.', look: 'dusk' },
        { title: 'Trams of the old town', text: 'Line 28 climbs the hill.', look: 'tram' },
      ],
    },
    {
      name: 'Bo',
      stories: [
        { title: 'Market morning', text: 'Stalls open at seven.', look: 'market' },
        { title: 'Lanterns by the river', text: 'The night market closes at one.', look: 'dusk' },
      ],
    },
  ]
  let open = $state(false)
  let current = $state(0)
  let seen = $state<string[]>([])
  const person = $derived(PEOPLE[current])

  const firstUnseen = (stories: { title: string }[]) =>
    Math.max(
      0,
      untrack(() => stories.findIndex((story) => !seen.includes(story.title))),
    )
  function onComplete() {
    if (current < PEOPLE.length - 1) current += 1
    else open = false
  }
</script>

<Dialog.Root {open} onOpenChange={(next) => (open = next)}>
  <div class="stories-tray">
    {#each PEOPLE as each, index (each.name)}
      <button
        type="button"
        class="stories-avatar"
        aria-label="Stories by {each.name}"
        data-seen={each.stories.every((story) => seen.includes(story.title)) ? '' : undefined}
        onclick={() => {
          current = index
          open = true
        }}
      >
        {each.name}
      </button>
    {/each}
  </div>
  <Dialog.Portal>
    <Dialog.Backdrop class="stories-backdrop" />
    <Dialog.Popup class="stories-popup">
      <Dialog.Title class="stories-title">Stories</Dialog.Title>
      {#key person.name}
        <Stories.Root
          class="stories"
          aria-label={person.name}
          count={person.stories.length}
          defaultValue={firstUnseen(person.stories)}
          onItemSeen={(index) => seen.push(person.stories[index].title)}
          onComplete={onComplete}
          onStartReached={() => (current = Math.max(0, current - 1))}
          {...play('Root')}
        >
          <div class="stories-chrome">
            <Stories.Progress class="stories-progress" {...play('Progress')}>
              {#each person.stories as story, index (story.title)}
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
            {#each person.stories as story, index (story.title)}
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
      {/key}
      <Dialog.Close class="button">Close</Dialog.Close>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
