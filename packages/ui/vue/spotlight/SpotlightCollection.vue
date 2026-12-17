<script setup lang="ts">
import { h, useSlots } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'

// `Spotlight.Collection` renders no element, so it has no `data-slot`. Its default slot goes to the
// Base UI part as it is.
const slots = useSlots()

const element = () => h(SpotlightPrimitive.Collection, null, slots)
</script>

<template>
  <component :is="element()" />
</template>
