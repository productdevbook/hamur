import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
import { Timer, TimerLabel, TimerTrigger, TimerValue } from '../../solid/timer.tsx'
import * as styles from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'
import { button, duration, expectPressStarts, expectTimer } from '../timer-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function Example() {
  return (
    <Timer class="mt-7" duration={duration}>
      <TimerLabel>Time left</TimerLabel>
      <TimerValue />
      <TimerTrigger action="toggle" />
      <TimerTrigger action="reset" />
    </Timer>
  )
}

describe('Timer', () => {
  it("renders the Label over the Value and the outline icon Triggers with lucide's icons", async () => {
    await render(() => <Example />)
    expectTimer(classNames, iconClassNames)
  })

  it('starts the run on a press of the toggle', async () => {
    await render(() => <Example />)
    await expectPressStarts(interact)
  })
})
