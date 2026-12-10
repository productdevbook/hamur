<script lang="ts">
  import { Timer, TimerLabel, TimerTrigger, TimerValue } from '@hamur/ui/svelte/timer/index.js'
</script>

<Timer duration={300000}>
  <TimerLabel>Time left to answer</TimerLabel>
  <TimerValue />
  <TimerTrigger action="toggle" />
  <TimerTrigger action="reset" />
</Timer>
