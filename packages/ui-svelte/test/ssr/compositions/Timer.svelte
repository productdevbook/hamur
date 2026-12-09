<script lang="ts">
  import { Timer } from '../../../src/timer'
</script>

<Timer.Root duration={300000}>
  <Timer.Label>Time left</Timer.Label>
  <Timer.Value>
    <Timer.Segment unit="minutes" />
    <Timer.SegmentLabel unit="minutes" />
    <Timer.Separator />
    <Timer.Segment unit="seconds" />
    <Timer.SegmentLabel unit="seconds" />
  </Timer.Value>
  <Timer.Trigger action="toggle" />
  <Timer.Trigger action="reset">Reset</Timer.Trigger>
</Timer.Root>
