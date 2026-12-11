<script setup lang="ts">
import { Breadcrumb } from '@hamur/ui-vue/breadcrumb'
import { play } from './_play'

const trail = [
  { label: 'Home', href: '#home' },
  { label: 'Settings', href: '#settings' },
  { label: 'Account', href: '#account' },
]
</script>

<template>
  <Breadcrumb.Root v-bind="play('Root')">
    <Breadcrumb.List class="breadcrumb-list" v-bind="play('List')">
      <template v-for="level in trail" :key="level.href">
        <Breadcrumb.Item class="breadcrumb-item" v-bind="play('Item')">
          <Breadcrumb.Link class="breadcrumb-link" :href="level.href" v-bind="play('Link')">
            {{ level.label }}
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator class="breadcrumb-separator" v-bind="play('Separator')">
          <svg class="breadcrumb-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" />
          </svg>
        </Breadcrumb.Separator>
      </template>
      <Breadcrumb.Item class="breadcrumb-item" v-bind="play('Item')">
        <Breadcrumb.Page class="breadcrumb-page" v-bind="play('Page')">Security</Breadcrumb.Page>
      </Breadcrumb.Item>
    </Breadcrumb.List>
  </Breadcrumb.Root>
</template>
