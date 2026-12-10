import { Tabs } from '@hamur/ui-solid/tabs'

export default function TabsAnimatedPanelsExample() {
  return (
    <Tabs.Root class="tabs" defaultValue="overview">
      <Tabs.List class="tabs-list">
        <Tabs.Tab class="tab" value="overview">
          Overview
        </Tabs.Tab>
        <Tabs.Tab class="tab" value="projects">
          Projects
        </Tabs.Tab>
        <Tabs.Tab class="tab" value="account">
          Account
        </Tabs.Tab>
        <Tabs.Indicator class="tabs-indicator" />
      </Tabs.List>
      <div class="tabs-panel-viewport">
        <Tabs.Panel class="tabs-panel tabs-panel-slide" value="overview">
          <p>Workspace stats and activity.</p>
        </Tabs.Panel>
        <Tabs.Panel class="tabs-panel tabs-panel-slide" value="projects">
          <p>Milestones and deadlines.</p>
        </Tabs.Panel>
        <Tabs.Panel class="tabs-panel tabs-panel-slide" value="account">
          <p>Profile and preferences.</p>
        </Tabs.Panel>
      </div>
    </Tabs.Root>
  )
}
