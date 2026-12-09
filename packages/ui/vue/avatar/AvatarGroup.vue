<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { avatarGroupClassName } from '../../styles/avatar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="avatar-group" :class="cn(avatarGroupClassName, props.class)">
    <slot />
  </div>
</template>
