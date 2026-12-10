<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Form } from '../../../src/form'

  // `Form.validate` is an exported function of the component instance, so the test reaches it
  // through `bind:this`, the Svelte analogue of React's `actionsRef`.
  let {
    onHandle,
    ref = $bindable(null),
    children,
    ...rest
  }: {
    onHandle?: (handle: { validate: (fieldName?: string) => unknown }) => void
    ref?: HTMLFormElement | null
    children?: Snippet
    [key: string]: unknown
  } = $props()

  let form: { validate: (fieldName?: string) => unknown } | undefined = $state()

  $effect.pre(() => {
    if (form) {
      onHandle?.(form)
    }
  })
</script>

<Form bind:this={form} bind:ref {...rest}>
  {@render children?.()}
</Form>
