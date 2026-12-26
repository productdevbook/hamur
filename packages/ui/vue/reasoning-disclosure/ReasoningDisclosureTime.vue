<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ReasoningDisclosure as ReasoningDisclosurePrimitive } from '@hamur/ui-vue/reasoning-disclosure'
import { reasoningDisclosureTimeClassName } from '../../styles/reasoning-disclosure.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ReasoningDisclosurePrimitive.Time
    data-slot="reasoning-disclosure-time"
    :class="cn(reasoningDisclosureTimeClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ReasoningDisclosurePrimitive.Time>
</template>
