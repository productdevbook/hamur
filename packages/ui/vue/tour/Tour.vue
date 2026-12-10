<script setup lang="ts">
import { Tour as TourPrimitive, type TourChildRenderArgs, type TourStep } from '@hamur/ui-vue/tour'

// `steps` is declared because the Base UI part requires it; `v-model:open`, `v-model:step` and the
// rest fall through.
const props = defineProps<{ steps: readonly TourStep<any>[] }>()
defineSlots<{ default?: (args: TourChildRenderArgs<any>) => unknown }>()
</script>

<template>
  <TourPrimitive.Root v-slot="slotProps" :steps="props.steps">
    <slot v-bind="slotProps as unknown as TourChildRenderArgs<any>" />
  </TourPrimitive.Root>
</template>
