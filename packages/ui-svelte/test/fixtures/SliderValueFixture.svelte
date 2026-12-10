<script lang="ts">
  import { Slider } from '../../src/slider'

  let {
    onRender,
    ...props
  }: {
    /** Called with the arguments the `children` snippet of `Slider.Value` receives. */
    onRender: (formattedValues: readonly string[], values: readonly number[]) => void
    [key: string]: unknown
  } = $props()
</script>

<Slider.Root {...props}>
  <Slider.Value data-testid="output">
    {#snippet children(formattedValues, values)}
      {onRender(formattedValues, values)}
    {/snippet}
  </Slider.Value>
</Slider.Root>
