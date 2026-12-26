<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Log as LogPrimitive } from '@hamur/ui-vue/log'
import { logContentClassName } from '../../styles/log.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LogPrimitive.Content data-slot="log-content" :class="cn(logContentClassName, props.class)">
    <template v-if="$slots.default" #default><slot /></template>
  </LogPrimitive.Content>
</template>
