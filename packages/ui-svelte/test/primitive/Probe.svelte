<script lang="ts">
  import * as Parts from './parts/index.parts'

  let {
    checked = $bindable(),
    custom = false,
    seen,
    ...rest
  }: { checked?: boolean | undefined; custom?: boolean; seen?: (args: any) => void } & Record<
    string,
    unknown
  > = $props()
</script>

{#snippet rendered(props: any, state: any)}
  {seen?.({ props, state })}
  <em data-custom="yes" {...props}>{@render props.children?.()}</em>
{/snippet}

<Parts.Root bind:checked render={custom ? rendered : undefined} {...rest}>text</Parts.Root>
