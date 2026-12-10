<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Input as InputPrimitive } from '@hamur/ui-vue/input'
import { inputClassName } from '../../styles/input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InputPrimitive data-slot="input" :class="cn(inputClassName, props.class)" />
</template>
