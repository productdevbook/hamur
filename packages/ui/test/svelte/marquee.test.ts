import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/marquee.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../svelte/button'
import { button, expectMarquee, expectPressStops, items, label } from '../marquee-fixture.ts'
import MarqueeFixture from './fixtures/MarqueeFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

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

describe('Marquee', () => {
  it("renders the outline icon-sm PlayControl with lucide's icons and the faded Viewport", async () => {
    await mount(MarqueeFixture, { label, items })
    expectMarquee(classNames, iconClassNames)
  })

  it('stops the motion on a press of the PlayControl', async () => {
    await mount(MarqueeFixture, { label, items })
    await expectPressStops(interact)
  })
})
