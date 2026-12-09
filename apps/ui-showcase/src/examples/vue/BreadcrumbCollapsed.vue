<script setup lang="ts">
import { Breadcrumb } from '@hamur/ui-vue/breadcrumb'
import { Menu } from '@hamur/ui-vue/menu'
import { play } from '../play'

interface Level {
  label: string
  href: string
}

const levels: Level[] = [
  { label: 'Home', href: '#home' },
  { label: 'Docs', href: '#docs' },
  { label: 'Components', href: '#components' },
  { label: 'Navigation', href: '#navigation' },
  { label: 'Breadcrumb', href: '#breadcrumb' },
  { label: 'API', href: '#api' },
]
</script>

<template>
  <Breadcrumb.Root v-bind="play('Root')">
    <Breadcrumb.List class="breadcrumb-list" v-bind="play('List')">
      <Breadcrumb.Collection
        v-slot="entry"
        :items="levels"
        :max-items="4"
        :items-after-collapse="2"
        v-bind="play('Collection')"
      >
        <Breadcrumb.Separator
          v-if="!(entry.type === 'ellipsis' ? entry.start === 0 : entry.first)"
          class="breadcrumb-separator"
          v-bind="play('Separator')"
        />
        <Breadcrumb.Item class="breadcrumb-item" v-bind="play('Item')">
          <Menu.Root v-if="entry.type === 'ellipsis'">
            <Menu.Trigger class="breadcrumb-ellipsis-trigger" :aria-label="entry.label">
              <Breadcrumb.Ellipsis v-bind="play('Ellipsis')" />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner :side-offset="6" align="start">
                <Menu.Popup class="menu">
                  <Menu.LinkItem
                    v-for="level in entry.items as Level[]"
                    :key="level.href"
                    class="menu-item breadcrumb-menu-link"
                    :href="level.href"
                  >
                    {{ level.label }}
                  </Menu.LinkItem>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <Breadcrumb.Page v-else-if="entry.last" class="breadcrumb-page" v-bind="play('Page')">
            {{ (entry.item as Level).label }}
          </Breadcrumb.Page>
          <Breadcrumb.Link
            v-else
            class="breadcrumb-link"
            :href="(entry.item as Level).href"
            v-bind="play('Link')"
          >
            {{ (entry.item as Level).label }}
          </Breadcrumb.Link>
        </Breadcrumb.Item>
      </Breadcrumb.Collection>
    </Breadcrumb.List>
  </Breadcrumb.Root>
</template>
