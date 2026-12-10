<script setup lang="ts">
import { Tour as TourPrimitive, type TourStep } from '@hamur/ui-vue/tour'

// `steps` is declared because the Base UI part requires it; `v-model:open`, `v-model:step` and the
// rest fall through.
const props = defineProps<{ steps: readonly TourStep<any>[] }>()
</script>

<template>
  <TourPrimitive.Root v-slot="slotProps" :steps="props.steps">
    <slot v-bind="slotProps" />
  </TourPrimitive.Root>
</template>
