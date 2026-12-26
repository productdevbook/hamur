<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { BottomNavigation as BottomNavigationPrimitive } from '@hamur/ui-vue/bottom-navigation'
import { bottomNavigationListClassName } from '../../styles/bottom-navigation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BottomNavigationPrimitive.List
    data-slot="bottom-navigation-list"
    :class="cn(bottomNavigationListClassName, props.class)"
  >
    <slot />
  </BottomNavigationPrimitive.List>
</template>
