<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Log as LogPrimitive } from '@hamur/ui-vue/log'
import { logViewportClassName } from '../../styles/log.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LogPrimitive.Viewport data-slot="log-viewport" :class="cn(logViewportClassName, props.class)">
    <template v-if="$slots.default" #default><slot /></template>
  </LogPrimitive.Viewport>
</template>
