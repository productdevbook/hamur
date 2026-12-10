<script lang="ts">
  import { Timer } from '../../src/timer'

  let { current = $bindable({ elapsed: 0, startedAt: null }), now = () => 0 }: Record<string, any> =
    $props()
</script>

<Timer.Root mode="stopwatch" value={current} {now} onValueChange={(next) => (current = next)}>
  <Timer.Value aria-label="Time" data-testid="value" />
  <Timer.Trigger action="toggle" data-testid="trigger">go</Timer.Trigger>
</Timer.Root>
