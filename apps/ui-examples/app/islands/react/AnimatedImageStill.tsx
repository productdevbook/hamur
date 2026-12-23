import { AnimatedImage } from '@hamur/ui-react/animated-image'
import ball from '../../assets/animated-image-ball.gif'
import ballStill from '../../assets/animated-image-ball-still.gif'
import { play } from './_play'

export default function AnimatedImageStillExample() {
  return (
    <div className="animated-image-demo">
      <AnimatedImage.Root className="animated-image" defaultPlaying={false} {...play('Root')}>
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
          stillSrc={ballStill}
          alt="A blue ball bouncing across a pale floor"
          width={240}
          height={160}
          {...play('Image')}
        />
      </AnimatedImage.Root>
      <p className="muted">
        With a still of its own the page already shows it under reduced motion before any script
        runs, and the animation is not downloaded until it plays.
      </p>
    </div>
  )
}
