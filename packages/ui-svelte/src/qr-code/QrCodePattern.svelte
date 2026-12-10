<script lang="ts">
  import { usePart } from '../internals/primitive.svelte'
  import type { QrCodePatternProps } from './types'

  /**
   * The dark modules, filled with `currentColor`. Place it inside the Frame. Renders a `<path>`.
   */
  let { ref = $bindable(null), ...rest }: QrCodePatternProps = $props()
  const part = usePart('qr-code', 'pattern', () => ({}), () => rest, { ref: (node) => (ref = node) })
</script>

<!-- A literal `path` is created in the SVG namespace; Part's `svelte:element` outside an `svg`
would create an HTML element. -->
{#if part.render}
  {@render part.render(part.props, part.state)}
{:else}
  <path {...part.props} />
{/if}
