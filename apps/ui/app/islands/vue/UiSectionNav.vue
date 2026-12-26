<script setup lang="ts">
import { ref } from 'vue'
import {
  SectionNav,
  SectionNavList,
  SectionNavItem,
  SectionNavLink,
  SectionNavIndicator,
} from '@hamur/ui/vue/section-nav'
const current = ref(0)
</script>

<template>
  <SectionNav class="max-w-sm" aria-label="On this page">
    <SectionNavList>
      <SectionNavItem>
        <SectionNavLink href="#installation" :active="current === 0" @click="current = 0"
          >Install</SectionNavLink
        >
      </SectionNavItem>
      <SectionNavItem>
        <SectionNavLink href="#usage" :active="current === 1" @click="current = 1"
          >Usage</SectionNavLink
        >
      </SectionNavItem>
      <SectionNavItem>
        <SectionNavLink href="#files" :active="current === 2" @click="current = 2"
          >Files</SectionNavLink
        >
      </SectionNavItem>
      <SectionNavIndicator> </SectionNavIndicator>
    </SectionNavList>
  </SectionNav>
</template>
