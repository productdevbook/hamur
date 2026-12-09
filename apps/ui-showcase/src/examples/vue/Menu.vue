<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'
import { play } from '../play'
</script>

<template>
  <Menu.Root v-bind="play('Root')">
    <Menu.Trigger class="button" v-bind="play('Trigger')">Open menu</Menu.Trigger>
    <Menu.Portal v-bind="play('Portal')">
      <Menu.Positioner :side-offset="6" v-bind="play('Positioner')">
        <Menu.Popup class="menu" v-bind="play('Popup')">
          <Menu.Item class="menu-item" v-bind="play('Item')">Rename</Menu.Item>
          <Menu.Item class="menu-item" v-bind="play('Item')">Duplicate</Menu.Item>
          <Menu.CheckboxItem
            class="menu-item"
            :default-checked="true"
            v-bind="play('CheckboxItem')"
          >
            Show grid
          </Menu.CheckboxItem>
          <Menu.SubmenuRoot v-bind="play('SubmenuRoot')">
            <Menu.SubmenuTrigger class="menu-item" v-bind="play('SubmenuTrigger')"
              >Share</Menu.SubmenuTrigger
            >
            <Menu.Portal v-bind="play('Portal')">
              <Menu.Positioner v-bind="play('Positioner')">
                <Menu.Popup class="menu" v-bind="play('Popup')">
                  <Menu.Item class="menu-item" v-bind="play('Item')">Copy link</Menu.Item>
                  <Menu.Item class="menu-item" v-bind="play('Item')">Email</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.SubmenuRoot>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
</template>
