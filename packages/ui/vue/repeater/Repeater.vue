<script setup lang="ts">
import { Repeater as RepeaterPrimitive } from '@hamur/ui-vue/repeater'
import { repeaterClassName } from '../../styles/repeater.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <RepeaterPrimitive.Root data-slot="repeater" :class="cn(repeaterClassName, props.class)">
    <slot />
  </RepeaterPrimitive.Root>
</template>
