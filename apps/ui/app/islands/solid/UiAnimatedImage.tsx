import {
  AnimatedImage,
  AnimatedImageImage,
  AnimatedImagePlayControl,
  AnimatedImageStill,
} from '@hamur/ui/solid/animated-image'
import photo from '../../../../ui-examples/app/assets/animated-image-ball.gif'

export default function AnimatedImageDemo() {
  return (
    <AnimatedImage>
      <AnimatedImagePlayControl>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M4 2l10 6-10 6z" />
        </svg>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 2h4v12H3zM9 2h4v12H9z" />
        </svg>
      </AnimatedImagePlayControl>
      <AnimatedImageImage
        src={photo}
        alt="A blue ball bouncing across a pale floor"
        width={240}
        height={160}
      />
      <AnimatedImageStill />
    </AnimatedImage>
  )
}
