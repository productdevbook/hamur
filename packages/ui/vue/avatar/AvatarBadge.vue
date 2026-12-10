<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { avatarBadgeClassName } from '../../styles/avatar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <span data-slot="avatar-badge" :class="cn(avatarBadgeClassName, props.class)">
    <slot />
  </span>
</template>
