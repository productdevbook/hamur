<script lang="ts">
  import { Meter } from '../../../src/meter'
</script>

<Meter.Root value={24}>
  <Meter.Label>Storage</Meter.Label>
  <Meter.Value />
  <Meter.Track>
    <Meter.Indicator />
  </Meter.Track>
</Meter.Root>
