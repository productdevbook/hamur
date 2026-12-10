import { Tabs } from '@hamur/ui-react/tabs'

export default function TabsAnimatedPanelsExample() {
  return (
    <Tabs.Root className="tabs" defaultValue="overview">
      <Tabs.List className="tabs-list">
        <Tabs.Tab className="tab" value="overview">
          Overview
        </Tabs.Tab>
        <Tabs.Tab className="tab" value="projects">
          Projects
        </Tabs.Tab>
        <Tabs.Tab className="tab" value="account">
          Account
        </Tabs.Tab>
        <Tabs.Indicator className="tabs-indicator" />
      </Tabs.List>
      <div className="tabs-panel-viewport">
        <Tabs.Panel className="tabs-panel tabs-panel-slide" value="overview">
          <p>Workspace stats and activity.</p>
        </Tabs.Panel>
        <Tabs.Panel className="tabs-panel tabs-panel-slide" value="projects">
          <p>Milestones and deadlines.</p>
        </Tabs.Panel>
        <Tabs.Panel className="tabs-panel tabs-panel-slide" value="account">
          <p>Profile and preferences.</p>
        </Tabs.Panel>
      </div>
    </Tabs.Root>
  )
}
