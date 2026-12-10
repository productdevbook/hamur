<script lang="ts">
  import { Timer, TimerLabel, TimerTrigger, TimerValue } from '../../../svelte/timer'

  let { duration }: { duration: number } = $props()
</script>

<Timer class="mt-7" {duration}>
  <TimerLabel>Time left</TimerLabel>
  <TimerValue />
  <TimerTrigger action="toggle" />
  <TimerTrigger action="reset" />
</Timer>
