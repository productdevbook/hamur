import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../vue/button'
import { Timer, TimerLabel, TimerTrigger, TimerValue } from '../../vue/timer'
import { button, duration, expectPressStarts, expectTimer } from '../timer-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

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

const example = () =>
  h(Timer, { class: 'mt-7', duration }, () => [
    h(TimerLabel, null, () => 'Time left'),
    h(TimerValue),
    h(TimerTrigger, { action: 'toggle' }),
    h(TimerTrigger, { action: 'reset' }),
  ])

describe('Timer', () => {
  it("renders the Label over the Value and the outline icon Triggers with lucide's icons", async () => {
    await render(example)
    expectTimer(classNames, iconClassNames)
  })

  it('starts the run on a press of the toggle', async () => {
    await render(example)
    await expectPressStarts()
  })
})
