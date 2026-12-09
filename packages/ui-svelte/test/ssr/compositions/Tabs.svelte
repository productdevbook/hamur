<script lang="ts">
  import { Tabs } from '../../../src/tabs'
</script>

<Tabs.Root defaultValue="overview">
  <Tabs.List>
    <Tabs.Tab value="overview">Overview</Tabs.Tab>
    <Tabs.Tab value="projects">Projects</Tabs.Tab>
    <Tabs.Indicator />
  </Tabs.List>
  <Tabs.Panel value="overview">Overview panel</Tabs.Panel>
  <Tabs.Panel value="projects" keepMounted>Projects panel</Tabs.Panel>
</Tabs.Root>
