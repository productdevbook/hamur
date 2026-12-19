<script setup lang="ts">
import { ref } from 'vue'
import { BottomNavigation } from '@hamur/ui-vue/bottom-navigation'
import { play } from './_play'

const ICONS = {
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  user: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
}

const DESTINATIONS = [
  { href: '#home', label: 'Home', icon: ICONS.home, active: true },
  { href: '#search', label: 'Search', icon: ICONS.search, active: false },
  { href: '#inbox', label: 'Inbox', icon: ICONS.inbox, active: false },
  { href: '#profile', label: 'Profile', icon: ICONS.user, active: false },
]

const CAPTIONS = [
  'Golden hour over the harbour.',
  'The market opens at seven.',
  'A quiet street after the rain.',
  'Fresh bread from the corner bakery.',
  'The ferry leaves at noon.',
  'Lanterns along the river path.',
  'A window seat with a long view.',
  'Low tide and a clear sky.',
]

const page = ref<HTMLElement | null>(null)
</script>

<template>
  <div class="bottom-navigation-phone bottom-navigation-floating">
    <div ref="page" class="bottom-navigation-page" role="region" aria-label="Photos" tabindex="0">
      <h3 class="bottom-navigation-title">Photos</h3>
      <p v-for="text in CAPTIONS" :key="text" class="bottom-navigation-card">{{ text }}</p>
    </div>
    <BottomNavigation.Root
      class="bottom-navigation"
      aria-label="Main"
      collapse-on-scroll="down"
      :scroll-container="page"
      v-bind="play('Root')"
    >
      <BottomNavigation.List class="bottom-navigation-list" v-bind="play('List')">
        <BottomNavigation.Item
          v-for="entry in DESTINATIONS"
          :key="entry.href"
          class="bottom-navigation-item"
          v-bind="play('Item')"
        >
          <BottomNavigation.Link
            class="bottom-navigation-link"
            :href="entry.href"
            :active="entry.active"
            v-bind="play('Link')"
          >
            <BottomNavigation.Icon class="bottom-navigation-icon" v-bind="play('Icon')">
              <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
                <path :d="entry.icon" />
              </svg>
            </BottomNavigation.Icon>
            <BottomNavigation.Label class="bottom-navigation-label" v-bind="play('Label')">{{
              entry.label
            }}</BottomNavigation.Label>
          </BottomNavigation.Link>
        </BottomNavigation.Item>
      </BottomNavigation.List>
    </BottomNavigation.Root>
  </div>
</template>
