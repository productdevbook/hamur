<script lang="ts">
  import { Checkbox } from '../../src/checkbox'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  let {
    checkboxProps = {},
    nativeButton = false,
    external = false,
    onsubmit,
    onkeydown,
    onSubmitClick,
  }: {
    checkboxProps?: Record<string, unknown>
    nativeButton?: boolean
    /** The checkbox sits outside the form and names it with `form`. */
    external?: boolean
    onsubmit?: (event: SubmitEvent) => void
    onkeydown?: (event: KeyboardEvent) => void
    onSubmitClick?: () => void
  } = $props()
</script>

{#if external}
  <Checkbox.Root name="test-checkbox" form="external-form" />
  <form id="external-form" {onsubmit}>
    <button type="submit">Submit</button>
  </form>
{:else}
  <Form {onsubmit} {onkeydown}>
    <Field.Root name="test-checkbox">
      {#if nativeButton}
        <Checkbox.Root nativeButton {...checkboxProps}>
          {#snippet render(props)}<button {...props}></button>{/snippet}
        </Checkbox.Root>
      {:else}
        <Checkbox.Root {...checkboxProps} />
      {/if}
    </Field.Root>
    <button type="submit" onclick={onSubmitClick}>Submit</button>
  </Form>
{/if}
