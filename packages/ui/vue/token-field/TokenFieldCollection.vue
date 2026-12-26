<script setup lang="ts">
import { h, useSlots } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'

const slots = useSlots()

const element = () => h(TokenFieldPrimitive.Collection, null, slots)
</script>

<template>
  <component :is="element()" />
</template>
