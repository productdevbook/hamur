<script setup lang="ts">
import { ref } from 'vue'
import { Drawer } from '@hamur/ui-vue/drawer'
import { DrillDownMenu } from '@hamur/ui-vue/drill-down-menu'
import { NavigationMenu } from '@hamur/ui-vue/navigation-menu'
import { play } from './_play'

interface Level {
  value?: string
  title?: string
  back?: string
  links: [string, string][]
  opens: [string, string][]
}

const LEVELS: Level[] = [
  {
    links: [
      ['#new', 'New in'],
      ['#sale', 'Sale'],
    ],
    opens: [
      ['men', 'Men'],
      ['women', 'Women'],
    ],
  },
  {
    value: 'men',
    title: 'Men',
    back: 'All departments',
    links: [
      ['#men', 'All Men'],
      ['#shirts', 'Shirts'],
    ],
    opens: [['shoes', 'Shoes']],
  },
  {
    value: 'shoes',
    title: 'Shoes',
    back: 'Men',
    links: [
      ['#shoes', 'All Shoes'],
      ['#boots', 'Boots'],
      ['#sneakers', 'Sneakers'],
    ],
    opens: [],
  },
  {
    value: 'women',
    title: 'Women',
    back: 'All departments',
    links: [
      ['#women', 'All Women'],
      ['#dresses', 'Dresses'],
      ['#bags', 'Bags'],
    ],
    opens: [],
  },
]

// The app knows where each page sits: the menu opens there.
const PATHS: Record<string, string[]> = {
  '#men': ['men'],
  '#shirts': ['men'],
  '#shoes': ['men', 'shoes'],
  '#boots': ['men', 'shoes'],
  '#sneakers': ['men', 'shoes'],
  '#women': ['women'],
  '#dresses': ['women'],
  '#bags': ['women'],
}

const LABELS = Object.fromEntries(LEVELS.flatMap((level) => level.links))
const SECTIONS = LEVELS.filter((level) => level.value === 'men' || level.value === 'women')

const route = ref('#boots')
const open = ref(false)

function setOpen(next: boolean) {
  open.value = next
}

function go(href: string) {
  route.value = href
  open.value = false
}
</script>

<template>
  <div class="drill-down-page drill-down-page-resize">
    <div class="drill-down-bar">
      <Drawer.Root swipe-direction="left" :open="open" @open-change="setOpen">
        <Drawer.Trigger class="drill-down-bar-button drill-down-narrow">Menu</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Backdrop class="drill-down-backdrop" />
          <Drawer.Viewport class="drill-down-drawer-viewport">
            <Drawer.Popup class="drill-down-drawer">
              <Drawer.Content>
                <div class="drill-down-drawer-head">
                  <Drawer.Title class="drill-down-drawer-title">Shop</Drawer.Title>
                  <Drawer.Close class="drill-down-bar-button">Close</Drawer.Close>
                </div>
                <DrillDownMenu.Root
                  class="drill-down"
                  aria-label="Departments"
                  :default-path="PATHS[route]"
                  v-bind="play('Root')"
                >
                  <DrillDownMenu.Viewport class="drill-down-viewport" v-bind="play('Viewport')">
                    <DrillDownMenu.Level
                      v-for="level in LEVELS"
                      :key="level.value ?? ''"
                      :value="level.value"
                      class="drill-down-level"
                      v-bind="play('Level')"
                    >
                      <template v-if="level.back">
                        <DrillDownMenu.Back class="drill-down-back" v-bind="play('Back')">
                          {{ level.back }}
                        </DrillDownMenu.Back>
                        <DrillDownMenu.Title class="drill-down-heading" v-bind="play('Title')">
                          {{ level.title }}
                        </DrillDownMenu.Title>
                      </template>
                      <DrillDownMenu.List class="drill-down-list" v-bind="play('List')">
                        <DrillDownMenu.Item
                          v-for="[href, label] in level.links"
                          :key="href"
                          class="drill-down-entry"
                          v-bind="play('Item')"
                        >
                          <DrillDownMenu.Link
                            class="drill-down-link"
                            :href="href"
                            :active="route === href"
                            @click.prevent="go(href)"
                            v-bind="play('Link')"
                          >
                            {{ label }}
                          </DrillDownMenu.Link>
                        </DrillDownMenu.Item>
                        <DrillDownMenu.Item
                          v-for="[value, label] in level.opens"
                          :key="value"
                          class="drill-down-entry"
                          v-bind="play('Item')"
                        >
                          <DrillDownMenu.Trigger
                            class="drill-down-trigger"
                            :value="value"
                            v-bind="play('Trigger')"
                          >
                            {{ label }}
                          </DrillDownMenu.Trigger>
                        </DrillDownMenu.Item>
                      </DrillDownMenu.List>
                    </DrillDownMenu.Level>
                  </DrillDownMenu.Viewport>
                </DrillDownMenu.Root>
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
      <strong>Outfitters</strong>
      <NavigationMenu.Root class="drill-down-wide" aria-label="Departments">
        <NavigationMenu.List class="drill-down-sections">
          <NavigationMenu.Item
            v-for="section in SECTIONS"
            :key="section.value"
            :value="section.value"
          >
            <NavigationMenu.Trigger class="drill-down-section">{{
              section.title
            }}</NavigationMenu.Trigger>
            <NavigationMenu.Content class="drill-down-pane">
              <NavigationMenu.Link
                v-for="[href, label] in section.links"
                :key="href"
                class="drill-down-link"
                :href="href"
                :active="route === href"
                close-on-click
                @click.prevent="go(href)"
              >
                {{ label }}
              </NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner class="drill-down-positioner" :side-offset="8">
            <NavigationMenu.Popup class="drill-down-popup">
              <NavigationMenu.Viewport class="drill-down-panes" />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    </div>
    <p class="drill-down-current">Current page: {{ LABELS[route] }}</p>
  </div>
</template>
