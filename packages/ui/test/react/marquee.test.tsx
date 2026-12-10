import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../react/button.tsx'
import {
  Marquee,
  MarqueeContent,
  MarqueePlayControl,
  MarqueeViewport,
} from '../../react/marquee.tsx'
import * as styles from '../../styles/marquee.ts'
import { cn } from '../../styles/utils.ts'
import { button, expectMarquee, expectPressStops, items, label } from '../marquee-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: cn(styles.marqueeClassName, 'mt-7'),
  control: cn(buttonVariants(button), styles.marqueePlayControlClassName),
  viewport: styles.marqueeViewportClassName,
  content: styles.marqueeContentClassName,
}

const iconClassNames = {
  pause: styles.marqueePlayControlPauseClassName,
  play: styles.marqueePlayControlPlayClassName,
}

function Example() {
  return (
    <Marquee className="mt-7" aria-label={label}>
      <MarqueePlayControl />
      <MarqueeViewport>
        <MarqueeContent>
          {items.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </MarqueeContent>
      </MarqueeViewport>
    </Marquee>
  )
}

describe('Marquee', () => {
  it("renders the outline icon-sm PlayControl with lucide's icons and the faded Viewport", async () => {
    await render(<Example />)
    expectMarquee(classNames, iconClassNames)
  })

  it('stops the motion on a press of the PlayControl', async () => {
    await render(<Example />)
    await expectPressStops(interact)
  })
})
