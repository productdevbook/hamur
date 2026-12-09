<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Field as FieldPrimitive } from '@hamur/ui-vue/field'
import { fieldVariants } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

// base-vega's field is plain elements; here the parts are Base UI's Field and Fieldset, so the
// label, description and error are wired to the control and `data-invalid`/`data-disabled` come
// from the field's state (10 · As built, BN-320).
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    orientation?: VariantProps<typeof fieldVariants>['orientation']
  }>(),
  { orientation: 'vertical' },
)
</script>

<template>
  <FieldPrimitive.Root
    role="group"
    data-slot="field"
    :data-orientation="orientation"
    :class="cn(fieldVariants({ orientation }), props.class)"
  >
    <slot />
  </FieldPrimitive.Root>
</template>
