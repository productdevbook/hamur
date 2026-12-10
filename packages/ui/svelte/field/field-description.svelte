<script lang="ts">
  import type { ClassValue, HTMLAttributes } from 'svelte/elements'
  import {
    Field as FieldPrimitive,
    unstable_useHasFieldRoot,
    type FieldDescriptionProps,
  } from '@hamur/ui-svelte/field'
  import { fieldDescriptionClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: FieldDescriptionProps & { class?: ClassValue } = $props()

  // Base UI's description needs a Field; shadcn's is a `<p>` that may sit in a FieldSet with
  // none, so outside a Field it is that `<p>`.
  const inField = unstable_useHasFieldRoot()
</script>

{#if inField}
  <FieldPrimitive.Description
    bind:ref
    data-slot="field-description"
    class={cn(fieldDescriptionClassName, className)}
    {children}
    {...restProps}
  />
{:else}
  <p
    bind:this={ref}
    data-slot="field-description"
    class={cn(fieldDescriptionClassName, className)}
    {...restProps as HTMLAttributes<HTMLParagraphElement>}
  >
    {@render children?.()}
  </p>
{/if}
