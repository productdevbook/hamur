<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Log as LogPrimitive } from '@hamur/ui-vue/log'
import { logStatusClassName } from '../../styles/log.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LogPrimitive.Status data-slot="log-status" :class="cn(logStatusClassName, props.class)" />
</template>
