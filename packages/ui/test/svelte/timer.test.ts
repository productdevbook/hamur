import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../svelte/button'
import { button, duration, expectPressStarts, expectTimer } from '../timer-fixture.ts'
import TimerFixture from './fixtures/TimerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.timerClassName, 'mt-7'),
  label: styles.timerLabelClassName,
  value: styles.timerValueClassName,
  trigger: cn(buttonVariants(button), styles.timerTriggerClassName),
}

const iconClassNames = {
  play: styles.timerTriggerPlayClassName,
  pause: styles.timerTriggerPauseClassName,
  restart: styles.timerTriggerRestartClassName,
}

describe('Timer', () => {
  it("renders the Label over the Value and the outline icon Triggers with lucide's icons", async () => {
    await mount(TimerFixture, { duration })
    expectTimer(classNames, iconClassNames)
  })

  it('starts the run on a press of the toggle', async () => {
    await mount(TimerFixture, { duration })
    await expectPressStarts(interact)
  })
})
