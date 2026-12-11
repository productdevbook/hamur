<script setup lang="ts">
import { ref } from 'vue'
import { Menu, type MenuChangeEventDetails } from '@hamur/ui-vue/menu'

const itemGroups = {
  library: ['Add to library', 'Add to favorites'],
  playback: ['Play', 'Add to queue'],
  share: ['Share', 'Copy link'],
}

const mediaMenu = Menu.createHandle<keyof typeof itemGroups>()
const open = ref(false)
const activeTrigger = ref<string | null>(null)

function handleOpenChange(isOpen: boolean, details: MenuChangeEventDetails) {
  open.value = isOpen
  if (isOpen) activeTrigger.value = details.trigger?.id ?? null
}

function openPlayback() {
  activeTrigger.value = 'menu-trigger-2'
  open.value = true
}
</script>

<template>
  <div class="menu-row">
    <Menu.Trigger class="button" :handle="mediaMenu" id="menu-trigger-1" payload="library">
      Library
    </Menu.Trigger>
    <Menu.Trigger class="button" :handle="mediaMenu" id="menu-trigger-2" payload="playback">
      Playback
    </Menu.Trigger>
    <Menu.Trigger class="button" :handle="mediaMenu" id="menu-trigger-3" payload="share">
      Share
    </Menu.Trigger>
    <button type="button" class="button" @click="openPlayback">Open playback (controlled)</button>
  </div>
  <Menu.Root
    v-slot="{ payload }"
    :handle="mediaMenu"
    :open="open"
    :trigger-id="activeTrigger"
    @open-change="handleOpenChange"
  >
    <Menu.Portal>
      <Menu.Positioner :side-offset="8" align="start">
        <Menu.Popup class="menu">
          <template v-if="payload">
            <Menu.Item
              v-for="label in itemGroups[payload as keyof typeof itemGroups]"
              :key="label"
              class="menu-item"
            >
              {{ label }}
            </Menu.Item>
          </template>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
</template>
