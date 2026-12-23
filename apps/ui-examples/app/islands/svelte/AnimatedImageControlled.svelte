<script lang="ts">
  import { AnimatedImage } from '@hamur/ui-svelte/animated-image'
  import ball from '../../assets/animated-image-ball.gif'
  import { play } from './_play'

  const BALLS = ['First bouncing ball', 'Second bouncing ball']
  let playing = $state([true, true])
  let any = $derived(playing.some(Boolean))

  function toggleAll() {
    const next = !any
    playing = playing.map(() => next)
  }
</script>

<div class="animated-image-demo">
  <button type="button" class="button" onclick={toggleAll}>{any ? 'Stop all' : 'Play all'}</button>
  <div class="animated-image-pair">
    {#each BALLS as name, index (name)}
      <AnimatedImage.Root
        class="animated-image"
        playing={playing[index]}
        {...play('Root', { onPlayingChange: (next: boolean) => (playing[index] = next) })}
      >
        <AnimatedImage.PlayControl class="animated-image-control" {...play('PlayControl')}>
          <svg class="animated-image-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3h2.5v10H5zM10 3h2.5v10H10z" />
          </svg>
          <svg class="animated-image-icon-play" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3l8 5-8 5z" />
          </svg>
        </AnimatedImage.PlayControl>
        <AnimatedImage.Image
          class="animated-image-img"
          src={ball}
          alt={name}
          width={240}
          height={160}
          {...play('Image')}
        />
        <AnimatedImage.Still class="animated-image-still" {...play('Still')} />
      </AnimatedImage.Root>
    {/each}
  </div>
</div>
