import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/marquee.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../vue/button'
import { Marquee, MarqueeContent, MarqueePlayControl, MarqueeViewport } from '../../vue/marquee'
import { button, expectMarquee, expectPressStops, items, label } from '../marquee-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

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

const example = () =>
  h(Marquee, { class: 'mt-7', 'aria-label': label }, () => [
    h(MarqueePlayControl),
    h(MarqueeViewport, null, () =>
      h(MarqueeContent, null, () => items.map((item) => h('span', item))),
    ),
  ])

describe('Marquee', () => {
  it("renders the outline icon-sm PlayControl with lucide's icons and the faded Viewport", async () => {
    await render(example)
    expectMarquee(classNames, iconClassNames)
  })

  it('stops the motion on a press of the PlayControl', async () => {
    await render(example)
    await expectPressStops()
  })
})
