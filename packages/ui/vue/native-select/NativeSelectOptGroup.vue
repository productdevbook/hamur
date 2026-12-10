<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { nativeSelectOptGroupClassName } from '../../styles/native-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <optgroup
    data-slot="native-select-optgroup"
    :class="cn(nativeSelectOptGroupClassName, props.class)"
  >
    <slot />
  </optgroup>
</template>
