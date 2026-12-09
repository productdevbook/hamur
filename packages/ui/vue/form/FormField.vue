<script setup lang="ts">
import { Field as FieldPrimitive } from '@hamur/ui-vue/field'

// Base UI's field root: `name`, `validate`, `validationMode` and the rest fall through. shadcn's
// `render={({ field }) => <FormItem>…</FormItem>}` is `:render="h(FormItem)"` here, so the item is
// the field's element.
</script>

<template>
  <FieldPrimitive.Root data-slot="form-field">
    <slot />
  </FieldPrimitive.Root>
</template>
