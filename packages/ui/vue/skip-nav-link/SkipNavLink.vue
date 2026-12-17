<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SkipNavLink as SkipNavLinkPrimitive } from '@hamur/ui-vue/skip-nav-link'
import { skipNavLinkClassName } from '../../styles/skip-nav-link.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; targetId?: string }>()
</script>

<template>
  <SkipNavLinkPrimitive
    data-slot="skip-nav-link"
    :target-id="props.targetId"
    :class="cn(skipNavLinkClassName, props.class)"
  >
    <slot />
  </SkipNavLinkPrimitive>
</template>
