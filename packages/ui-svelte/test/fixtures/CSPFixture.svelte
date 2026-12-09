<script lang="ts">
  import { CSPProvider } from '../../src/csp-provider'
  import InlineStyle from '../../src/internals/InlineStyle.svelte'

  let {
    nonce,
    disableStyleElements,
    inner,
    outside = false,
  }: {
    nonce?: string | undefined
    disableStyleElements?: boolean | undefined
    /** Props of a provider nested in the first one. */
    inner?: { nonce?: string | undefined; disableStyleElements?: boolean | undefined } | undefined
    outside?: boolean
  } = $props()

  const css = '.base-ui-disable-scrollbar > .part { scrollbar-width: none; }'
</script>

{#if outside}
  <InlineStyle css={css.replace('.part', '.outside')} />
{:else}
  <CSPProvider {nonce} {disableStyleElements}>
    <InlineStyle css={css.replace('.part', '.outer')} />
    {#if inner}
      <CSPProvider {...inner}>
        <InlineStyle css={css.replace('.part', '.inner')} />
      </CSPProvider>
    {/if}
  </CSPProvider>
{/if}
