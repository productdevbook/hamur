<script lang="ts">
  import { Toggle } from '../../src/toggle'
  import type { ToggleProps } from '../../src/toggle'

  const value = 'bold' as 'bold' | 'italic'
  const props: ToggleProps<'bold' | 'italic'> = { value }
  // @ts-expect-error: `value` is typed against the toggle's values
  const wrong: ToggleProps<'bold' | 'italic'> = { value: 'underline' }
  void wrong
</script>

<Toggle {value} {...props}>Bold</Toggle>
