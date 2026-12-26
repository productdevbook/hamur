<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { BottomNavigation as BottomNavigationPrimitive } from '@hamur/ui-vue/bottom-navigation'
import { bottomNavigationItemClassName } from '../../styles/bottom-navigation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BottomNavigationPrimitive.Item
    data-slot="bottom-navigation-item"
    :class="cn(bottomNavigationItemClassName, props.class)"
  >
    <slot />
  </BottomNavigationPrimitive.Item>
</template>
