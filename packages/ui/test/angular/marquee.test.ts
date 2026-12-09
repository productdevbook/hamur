import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  Marquee,
  MarqueeContent,
  MarqueePlayControl,
  MarqueeViewport,
} from '../../angular/marquee/marquee.ts'
import * as styles from '../../styles/marquee.ts'
import { cn } from '../../styles/utils.ts'
import { button, expectMarquee, expectPressStops, items, label } from '../marquee-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Marquee, MarqueePlayControl, MarqueeViewport, ...MarqueeContent]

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

const template = `<div uiMarquee aria-label="${label}" [class]="'mt-7'">
  <button uiMarqueePlayControl></button>
  <div uiMarqueeViewport>
    <ng-template uiMarqueeContent let-props="props">
      <div [uiMarqueeContentElement]="props">${items.map((item) => `<span>${item}</span>`).join('')}</div>
    </ng-template>
  </div>
</div>`

async function press(action: () => void) {
  action()
  await flush()
}

describe('Marquee', () => {
  it("renders the outline icon-sm PlayControl with lucide's icons and the faded Viewport", async () => {
    await renderTemplate(parts, template)
    await flush()
    expectMarquee(classNames, iconClassNames)
  })

  it('stops the motion on a press of the PlayControl', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectPressStops(press)
  })
})
