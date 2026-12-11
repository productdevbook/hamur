<script setup lang="ts">
import { NavigationMenu } from '@hamur/ui-vue/navigation-menu'
import { play } from './_play'

const guides = [
  { href: '#quick-start', title: 'Quick start', text: 'Install and build your first part.' },
  { href: '#accessibility', title: 'Accessibility', text: 'How the parts stay accessible.' },
]
const handbook = [
  { href: '#styling', title: 'Styling', text: 'Plain CSS, Tailwind or CSS modules.' },
  { href: '#animation', title: 'Animation', text: 'Transitions on the data attributes.' },
  { href: '#composition', title: 'Composition', text: 'Swap in your own elements.' },
]
const items = [
  { value: 'guides', label: 'Guides', links: guides },
  { value: 'handbook', label: 'Handbook', links: handbook },
]
</script>

<template>
  <NavigationMenu.Root class="nav" v-bind="play('Root')">
    <NavigationMenu.List class="nav-list" v-bind="play('List')">
      <NavigationMenu.Item
        v-for="item in items"
        :key="item.value"
        :value="item.value"
        v-bind="play('Item')"
      >
        <NavigationMenu.Trigger class="nav-trigger" v-bind="play('Trigger')">
          {{ item.label }}
          <NavigationMenu.Icon class="nav-icon" v-bind="play('Icon')" />
        </NavigationMenu.Trigger>
        <NavigationMenu.Content class="nav-content" v-bind="play('Content')">
          <NavigationMenu.Link
            v-for="link in item.links"
            :key="link.href"
            class="nav-link"
            :href="link.href"
            v-bind="play('Link')"
          >
            <span class="nav-link-title">{{ link.title }}</span>
            <span class="muted">{{ link.text }}</span>
          </NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item v-bind="play('Item')">
        <NavigationMenu.Link class="nav-trigger" href="#changelog" v-bind="play('Link')"
          >Changelog</NavigationMenu.Link
        >
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Portal v-bind="play('Portal')">
      <NavigationMenu.Positioner
        class="nav-positioner"
        :side-offset="8"
        :collision-padding="16"
        v-bind="play('Positioner')"
      >
        <NavigationMenu.Popup class="nav-popup" v-bind="play('Popup')">
          <NavigationMenu.Arrow class="arrow" v-bind="play('Arrow')" />
          <NavigationMenu.Viewport class="nav-viewport" v-bind="play('Viewport')" />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    </NavigationMenu.Portal>
  </NavigationMenu.Root>
</template>
