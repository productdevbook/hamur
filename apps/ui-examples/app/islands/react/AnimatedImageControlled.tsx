import * as React from 'react'
import { AnimatedImage } from '@hamur/ui-react/animated-image'
import ball from '../../assets/animated-image-ball.gif'
import { play } from './_play'

const BALLS = ['First bouncing ball', 'Second bouncing ball']

export default function AnimatedImageControlledExample() {
  const [playing, setPlaying] = React.useState([true, true])
  const set = (index: number, next: boolean) =>
    setPlaying((all) => all.map((value, i) => (i === index ? next : value)))
  const any = playing.some(Boolean)
  return (
    <div className="animated-image-demo">
      <button type="button" className="button" onClick={() => setPlaying(playing.map(() => !any))}>
        {any ? 'Stop all' : 'Play all'}
      </button>
      <div className="animated-image-pair">
        {BALLS.map((name, index) => (
          <AnimatedImage.Root
            key={name}
            className="animated-image"
            playing={playing[index]}
            {...play('Root', { onPlayingChange: (next: boolean) => set(index, next) })}
          >
            <AnimatedImage.PlayControl className="animated-image-control" {...play('PlayControl')}>
              <svg className="animated-image-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 3h2.5v10H5zM10 3h2.5v10H10z" />
              </svg>
              <svg className="animated-image-icon-play" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 3l8 5-8 5z" />
              </svg>
            </AnimatedImage.PlayControl>
            <AnimatedImage.Image
              className="animated-image-img"
              src={ball}
              alt={name}
              width={240}
              height={160}
              {...play('Image')}
            />
            <AnimatedImage.Still className="animated-image-still" {...play('Still')} />
          </AnimatedImage.Root>
        ))}
      </div>
    </div>
  )
}
