<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Log as LogPrimitive } from '@hamur/ui-vue/log'
import { logClassName } from '../../styles/log.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LogPrimitive.Root data-slot="log" :class="cn(logClassName, props.class)"
    ><template v-if="$slots.default" #default><slot /></template
  ></LogPrimitive.Root>
</template>
