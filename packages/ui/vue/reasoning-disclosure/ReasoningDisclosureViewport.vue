<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ReasoningDisclosure as ReasoningDisclosurePrimitive } from '@hamur/ui-vue/reasoning-disclosure'
import { reasoningDisclosureViewportClassName } from '../../styles/reasoning-disclosure.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ReasoningDisclosurePrimitive.Viewport
    data-slot="reasoning-disclosure-viewport"
    :class="cn(reasoningDisclosureViewportClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ReasoningDisclosurePrimitive.Viewport>
</template>
