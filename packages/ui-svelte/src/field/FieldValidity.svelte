<script lang="ts">
  import type { FieldApi } from '@hamur/ui-dom/field'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { FieldValidityProps, FieldValidityState } from './types'

  let { children }: FieldValidityProps = $props()

  const instance = useInstance('field')
  if (!instance) {
    throw new Error(
      'Base UI: FieldRootContext is missing. Field parts must be placed within <Field.Root>.',
    )
  }
  const validity = useSelect(instance, (instance.api as FieldApi).validity)
</script>

{@render children?.(validity.value as FieldValidityState)}
