import { Timer, TimerLabel, TimerTrigger, TimerValue } from '@hamur/ui/solid/timer'

export default function TimerDemo() {
  return (
    <Timer duration={300000}>
      <TimerLabel>Time left to answer</TimerLabel>
      <TimerValue />
      <TimerTrigger action="toggle" />
      <TimerTrigger action="reset" />
    </Timer>
  )
}
