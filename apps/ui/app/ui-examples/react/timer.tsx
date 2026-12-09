import { Timer, TimerLabel, TimerTrigger, TimerValue } from '@/components/ui/timer'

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
