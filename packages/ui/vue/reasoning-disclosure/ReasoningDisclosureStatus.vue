<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ReasoningDisclosure as ReasoningDisclosurePrimitive } from '@hamur/ui-vue/reasoning-disclosure'
import { reasoningDisclosureStatusClassName } from '../../styles/reasoning-disclosure.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ReasoningDisclosurePrimitive.Status
    data-slot="reasoning-disclosure-status"
    :class="cn(reasoningDisclosureStatusClassName, props.class)"
  />
</template>
