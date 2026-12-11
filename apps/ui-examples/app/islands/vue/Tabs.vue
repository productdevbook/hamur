<script setup lang="ts">
import { Tabs } from '@hamur/ui-vue/tabs'
import { play } from './_play'
</script>

<template>
  <Tabs.Root class="tabs" default-value="overview" v-bind="play('Root')">
    <Tabs.List class="tabs-list" aria-label="Workspace" v-bind="play('List')">
      <Tabs.Tab class="tab" value="overview" v-bind="play('Tab')">Overview</Tabs.Tab>
      <Tabs.Tab class="tab" value="projects" v-bind="play('Tab')">Projects</Tabs.Tab>
      <Tabs.Tab class="tab" value="billing" disabled v-bind="play('Tab')">Billing</Tabs.Tab>
      <Tabs.Tab class="tab" value="account" v-bind="play('Tab')">Account</Tabs.Tab>
      <Tabs.Indicator class="tabs-indicator" v-bind="play('Indicator')" />
    </Tabs.List>
    <Tabs.Panel class="tabs-panel" value="overview" v-bind="play('Panel')"
      >Workspace stats and activity.</Tabs.Panel
    >
    <Tabs.Panel class="tabs-panel" value="projects" v-bind="play('Panel')"
      >Milestones and deadlines.</Tabs.Panel
    >
    <Tabs.Panel class="tabs-panel" value="billing" v-bind="play('Panel')"
      >Invoices and plans.</Tabs.Panel
    >
    <Tabs.Panel class="tabs-panel" value="account" v-bind="play('Panel')"
      >Profile and preferences.</Tabs.Panel
    >
  </Tabs.Root>
</template>
