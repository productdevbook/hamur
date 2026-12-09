<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { avatarGroupCountClassName } from '../../styles/avatar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="avatar-group-count" :class="cn(avatarGroupCountClassName, props.class)">
    <slot />
  </div>
</template>
