<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ReasoningDisclosure as ReasoningDisclosurePrimitive } from '@hamur/ui-vue/reasoning-disclosure'
import { reasoningDisclosurePanelClassName } from '../../styles/reasoning-disclosure.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ReasoningDisclosurePrimitive.Panel
    data-slot="reasoning-disclosure-panel"
    :class="cn(reasoningDisclosurePanelClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ReasoningDisclosurePrimitive.Panel>
</template>
