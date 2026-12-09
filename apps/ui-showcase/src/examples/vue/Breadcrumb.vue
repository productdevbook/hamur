<script setup lang="ts">
import { Breadcrumb } from '@hamur/ui-vue/breadcrumb'
import { play } from '../play'
</script>

<template>
  <Breadcrumb.Root v-bind="play('Root')">
    <Breadcrumb.List class="breadcrumb-list" v-bind="play('List')">
      <Breadcrumb.Item class="breadcrumb-item" v-bind="play('Item')">
        <Breadcrumb.Link class="breadcrumb-link" href="#home" v-bind="play('Link')">
          Home
        </Breadcrumb.Link>
      </Breadcrumb.Item>
      <Breadcrumb.Separator class="breadcrumb-separator" v-bind="play('Separator')" />
      <Breadcrumb.Item class="breadcrumb-item" v-bind="play('Item')">
        <Breadcrumb.Link class="breadcrumb-link" href="#components" v-bind="play('Link')">
          Components
        </Breadcrumb.Link>
      </Breadcrumb.Item>
      <Breadcrumb.Separator class="breadcrumb-separator" v-bind="play('Separator')" />
      <Breadcrumb.Item class="breadcrumb-item" v-bind="play('Item')">
        <Breadcrumb.Link class="breadcrumb-link" href="#navigation" v-bind="play('Link')">
          Navigation
        </Breadcrumb.Link>
      </Breadcrumb.Item>
      <Breadcrumb.Separator class="breadcrumb-separator" v-bind="play('Separator')" />
      <Breadcrumb.Item class="breadcrumb-item" v-bind="play('Item')">
        <Breadcrumb.Page class="breadcrumb-page" v-bind="play('Page')">Breadcrumb</Breadcrumb.Page>
      </Breadcrumb.Item>
    </Breadcrumb.List>
  </Breadcrumb.Root>
</template>
