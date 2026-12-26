<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { BottomNavigation as BottomNavigationPrimitive } from '@hamur/ui-vue/bottom-navigation'
import { bottomNavigationLinkClassName } from '../../styles/bottom-navigation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BottomNavigationPrimitive.Link
    data-slot="bottom-navigation-item-link"
    :class="cn(bottomNavigationLinkClassName, props.class)"
  >
    <slot />
  </BottomNavigationPrimitive.Link>
</template>
