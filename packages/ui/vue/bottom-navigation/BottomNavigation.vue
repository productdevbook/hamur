<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { BottomNavigation as BottomNavigationPrimitive } from '@hamur/ui-vue/bottom-navigation'
import { bottomNavigationClassName } from '../../styles/bottom-navigation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <BottomNavigationPrimitive.Root
    data-slot="bottom-navigation"
    :class="cn(bottomNavigationClassName, props.class)"
  >
    <slot />
  </BottomNavigationPrimitive.Root>
</template>
