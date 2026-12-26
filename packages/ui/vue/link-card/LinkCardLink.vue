<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { LinkCard as LinkCardPrimitive } from '@hamur/ui-vue/link-card'
import { linkCardLinkClassName } from '../../styles/link-card.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LinkCardPrimitive.Link
    data-slot="link-card-link"
    :class="cn(linkCardLinkClassName, props.class)"
  >
    <slot />
  </LinkCardPrimitive.Link>
</template>
