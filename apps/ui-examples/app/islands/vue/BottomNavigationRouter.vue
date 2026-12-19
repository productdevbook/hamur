<script setup lang="ts">
import { computed, ref } from 'vue'
import { BottomNavigation } from '@hamur/ui-vue/bottom-navigation'
import { play } from './_play'

const ICONS = {
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  user: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
}

const PAGES = [
  {
    path: '/home',
    label: 'Home',
    icon: ICONS.home,
    text: 'Three new posts from the people you follow.',
  },
  {
    path: '/search',
    label: 'Search',
    icon: ICONS.search,
    text: 'Type a place, a person or a topic.',
  },
  { path: '/inbox', label: 'Inbox', icon: ICONS.inbox, text: 'Two replies are waiting for you.' },
  {
    path: '/profile',
    label: 'Profile',
    icon: ICONS.user,
    text: 'Your name, photo and account settings.',
  },
]

const path = ref('/home')
const page = computed(() => PAGES.find((entry) => entry.path === path.value) ?? PAGES[0])

function go(event: MouseEvent, next: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  path.value = next
}
</script>

<template>
  <div class="bottom-navigation-phone">
    <div class="bottom-navigation-page" role="region" aria-label="Page">
      <p class="bottom-navigation-address">{{ page.path }}</p>
      <h3 class="bottom-navigation-title">{{ page.label }}</h3>
      <p class="bottom-navigation-card">{{ page.text }}</p>
    </div>
    <BottomNavigation.Root class="bottom-navigation" aria-label="Main" v-bind="play('Root')">
      <BottomNavigation.List class="bottom-navigation-list" v-bind="play('List')">
        <BottomNavigation.Item
          v-for="entry in PAGES"
          :key="entry.path"
          class="bottom-navigation-item"
          v-bind="play('Item')"
        >
          <BottomNavigation.Link
            class="bottom-navigation-link"
            :href="entry.path"
            :active="entry.path === path"
            @click="go($event, entry.path)"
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
