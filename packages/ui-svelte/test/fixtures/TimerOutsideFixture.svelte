<script lang="ts">
  import { Timer } from '../../src/timer'
</script>

<Timer.Label data-testid="label">Label</Timer.Label>
<Timer.Value data-testid="value" aria-label="Time">content</Timer.Value>
<Timer.Segment unit="minutes" data-testid="segment" />
<Timer.SegmentLabel unit="minutes" data-testid="segment-label" />
<Timer.Separator data-testid="separator" />
<Timer.Trigger action="toggle" data-testid="trigger">Go</Timer.Trigger>
