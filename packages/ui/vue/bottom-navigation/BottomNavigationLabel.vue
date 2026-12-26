<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { BottomNavigation as BottomNavigationPrimitive } from '@hamur/ui-vue/bottom-navigation'
import { bottomNavigationLabelClassName } from '../../styles/bottom-navigation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BottomNavigationPrimitive.Label
    data-slot="bottom-navigation-item-label"
    :class="cn(bottomNavigationLabelClassName, props.class)"
  >
    <slot />
  </BottomNavigationPrimitive.Label>
</template>
