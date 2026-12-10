import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import { Timer, TimerLabel, TimerTrigger, TimerValue } from '../../angular/timer/timer.ts'
import * as styles from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'
import { button, duration, expectPressStarts, expectTimer } from '../timer-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Timer, TimerLabel, TimerValue, TimerTrigger]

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

const template = `<div uiTimer duration="${duration}" [class]="'mt-7'">
  <span uiTimerLabel>Time left</span>
  <time uiTimerValue></time>
  <button uiTimerTrigger action="toggle"></button>
  <button uiTimerTrigger action="reset"></button>
</div>`

async function press(action: () => void) {
  action()
  await flush()
}

describe('Timer', () => {
  it("renders the Label over the Value and the outline icon Triggers with lucide's icons", async () => {
    await renderTemplate(parts, template)
    await flush()
    expectTimer(classNames, iconClassNames)
  })

  it('starts the run on a press of the toggle', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectPressStarts(press)
  })
})
