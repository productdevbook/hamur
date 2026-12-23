import { createSignal, For } from 'solid-js'
import { AnimatedImage } from '@hamur/ui-solid/animated-image'
import ball from '../../assets/animated-image-ball.gif'
import { play } from './_play'

const BALLS = ['First bouncing ball', 'Second bouncing ball']

export default function AnimatedImageControlledExample() {
  const [playing, setPlaying] = createSignal([true, true])
  const set = (index: number, next: boolean) =>
    setPlaying((all) => all.map((value, i) => (i === index ? next : value)))
  const any = () => playing().some(Boolean)
  return (
    <div class="animated-image-demo">
      <button
        type="button"
        class="button"
        onClick={() => setPlaying((all) => all.map(() => !any()))}
      >
        {any() ? 'Stop all' : 'Play all'}
      </button>
      <div class="animated-image-pair">
        <For each={BALLS}>
          {(name, index) => (
            <AnimatedImage.Root
              class="animated-image"
              playing={playing()[index()]}
              {...play('Root', { onPlayingChange: (next: boolean) => set(index(), next) })}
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
          )}
        </For>
      </div>
    </div>
  )
}
