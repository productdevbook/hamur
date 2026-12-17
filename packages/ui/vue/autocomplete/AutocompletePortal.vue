<script setup lang="ts">
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
</script>

<template>
  <AutocompletePrimitive.Portal data-slot="autocomplete-portal">
    <slot />
  </AutocompletePrimitive.Portal>
</template>
