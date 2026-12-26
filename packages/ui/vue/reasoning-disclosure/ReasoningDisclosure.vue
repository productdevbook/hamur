<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ReasoningDisclosure as ReasoningDisclosurePrimitive } from '@hamur/ui-vue/reasoning-disclosure'
import { reasoningDisclosureClassName } from '../../styles/reasoning-disclosure.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ReasoningDisclosurePrimitive.Root
    data-slot="reasoning-disclosure"
    :class="cn(reasoningDisclosureClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ReasoningDisclosurePrimitive.Root>
</template>
