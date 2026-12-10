<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'

const menus = {
  library: {
    heading: 'Library',
    groups: [
      ['Add to library', 'Add to favorites'],
      ['Create playlist', 'Create station'],
    ],
  },
  playback: {
    heading: 'Playback',
    groups: [
      ['Play now', 'Add to queue'],
      ['Play next', 'Play last', 'Sleep timer'],
    ],
  },
  share: {
    heading: 'Share',
    groups: [
      ['Copy link', 'Copy embed code'],
      ['Share to contacts', 'Share to social'],
    ],
  },
}
type MenuKey = keyof typeof menus

const mediaMenu = Menu.createHandle<MenuKey>()
</script>

<template>
  <div class="menu-row">
    <Menu.Trigger class="button" :handle="mediaMenu" payload="library">Library</Menu.Trigger>
    <Menu.Trigger class="button" :handle="mediaMenu" payload="playback">Playback</Menu.Trigger>
    <Menu.Trigger class="button" :handle="mediaMenu" payload="share">Share</Menu.Trigger>
    <Menu.Root v-slot="{ payload }" :handle="mediaMenu" :modal="false">
      <Menu.Portal>
        <Menu.Positioner class="menu-morph-positioner" :side-offset="8" align="start">
          <Menu.Popup class="menu menu-morph">
            <Menu.Viewport class="menu-viewport">
              <template v-if="payload">
                <template v-for="(group, index) in menus[payload as MenuKey].groups" :key="index">
                  <Menu.Group>
                    <Menu.GroupLabel v-if="index === 0" class="menu-label">
                      {{ menus[payload as MenuKey].heading }}
                    </Menu.GroupLabel>
                    <Menu.Item v-for="item in group" :key="item" class="menu-item">
                      {{ item }}
                    </Menu.Item>
                  </Menu.Group>
                  <Menu.Separator
                    v-if="index < menus[payload as MenuKey].groups.length - 1"
                    class="menu-separator"
                  />
                </template>
              </template>
            </Menu.Viewport>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </div>
</template>
