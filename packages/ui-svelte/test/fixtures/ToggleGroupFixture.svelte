<script lang="ts">
  import { Toggle } from '../../src/toggle'
  import { ToggleGroup } from '../../src/toggle-group'

  let {
    initial = [],
    onGroupChange,
    cancel = false,
  }: {
    initial?: string[]
    onGroupChange?: (value: string[]) => void
    cancel?: boolean
  } = $props()
</script>

<ToggleGroup defaultValue={initial} multiple onValueChange={(value) => onGroupChange?.(value)}>
  <Toggle
    value="one"
    data-testid="one"
    onPressedChange={(_, details) => cancel && details.cancel()}
  >
    One
  </Toggle>
  <Toggle value="two" data-testid="two">Two</Toggle>
</ToggleGroup>
