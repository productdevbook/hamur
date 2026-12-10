<script lang="ts">
  import { Radio } from '../../src/radio'
  import { RadioGroup } from '../../src/radio-group'

  let {
    values = ['a', 'b', 'c'],
    disabledValue,
    radioProps = {},
    ...props
  }: {
    values?: string[]
    disabledValue?: string
    radioProps?: Record<string, unknown>
    [key: string]: unknown
  } = $props()
</script>

<RadioGroup data-testid="group" {...props}>
  {#each values as value (value)}
    <Radio.Root {value} disabled={value === disabledValue} data-testid={value} {...radioProps}>
      <Radio.Indicator data-testid={`${value}-indicator`} />
    </Radio.Root>
  {/each}
</RadioGroup>
<button type="button" data-testid="outside">Outside</button>
