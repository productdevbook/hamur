<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { BottomNavigation as BottomNavigationPrimitive } from '@hamur/ui-vue/bottom-navigation'
import { bottomNavigationBadgeClassName } from '../../styles/bottom-navigation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BottomNavigationPrimitive.Badge
    data-slot="bottom-navigation-item-badge"
    :class="cn(bottomNavigationBadgeClassName, props.class)"
  >
    <slot />
  </BottomNavigationPrimitive.Badge>
</template>
