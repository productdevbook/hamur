<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { LinkCard as LinkCardPrimitive } from '@hamur/ui-vue/link-card'
import { linkCardClassName } from '../../styles/link-card.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LinkCardPrimitive.Root data-slot="link-card" :class="cn(linkCardClassName, props.class)">
    <slot />
  </LinkCardPrimitive.Root>
</template>
