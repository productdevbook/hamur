<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Log as LogPrimitive } from '@hamur/ui-vue/log'
import { logItemClassName } from '../../styles/log.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LogPrimitive.Item data-slot="log-item" :class="cn(logItemClassName, props.class)"
    ><template v-if="$slots.default" #default><slot /></template
  ></LogPrimitive.Item>
</template>
