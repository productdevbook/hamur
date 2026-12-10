<script lang="ts">
  import { Progress } from '../../../src/progress'
</script>

<Progress.Root value={20}>
  <Progress.Label>Export data</Progress.Label>
  <Progress.Value />
  <Progress.Track>
    <Progress.Indicator />
  </Progress.Track>
</Progress.Root>
