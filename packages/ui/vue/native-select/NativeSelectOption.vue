<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { nativeSelectOptionClassName } from '../../styles/native-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <option data-slot="native-select-option" :class="cn(nativeSelectOptionClassName, props.class)">
    <slot />
  </option>
</template>
