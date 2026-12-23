<script lang="ts">
  import { DurationField } from '../../src/duration-field'

  let props: Record<string, any> = $props()
</script>

<DurationField.Root aria-label="Length" {...props}>
  <DurationField.Input />
</DurationField.Root>
