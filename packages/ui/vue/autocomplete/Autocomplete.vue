<script setup lang="ts">
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'

// No shadcn item: one name per Base UI part; `v-model:value` and every Base UI prop fall through.
</script>

<template>
  <AutocompletePrimitive.Root>
    <slot />
  </AutocompletePrimitive.Root>
</template>
