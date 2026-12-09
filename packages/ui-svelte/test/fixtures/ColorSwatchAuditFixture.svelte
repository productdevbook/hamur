<script lang="ts">
  import { ColorPicker } from '../../src/color-picker'
  import { ColorSwatch } from '../../src/color-swatch'

  let {
    variant = 'plain',
    swatch = {},
    picker = {},
    renderSwatch = false,
    ref = $bindable(null),
  }: Record<string, any> = $props()
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.empty}-${state.transparent}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#if variant === 'plain'}
  <ColorSwatch.Root data-testid="swatch" bind:ref render={renderSwatch ? custom : undefined} {...swatch} />
{:else if variant === 'picker'}
  <ColorPicker.Root defaultValue="#336699" {...picker}>
    <ColorSwatch.Root data-testid="swatch" {...swatch} />
  </ColorPicker.Root>
{:else if variant === 'picker-swatch'}
  <ColorPicker.Root defaultValue="#336699" {...picker}>
    <ColorPicker.Swatch data-testid="swatch" {...swatch} />
  </ColorPicker.Root>
{:else if variant === 'children'}
  <ColorSwatch.Root data-testid="swatch" {...swatch}><span data-testid="child">child</span></ColorSwatch.Root>
{/if}
