import { Tabs } from '@hamur/ui-react/tabs'
import { play } from './_play'

export default function TabsExample() {
  return (
    <Tabs.Root className="tabs" defaultValue="overview" {...play('Root')}>
      <Tabs.List className="tabs-list" aria-label="Workspace" {...play('List')}>
        <Tabs.Tab className="tab" value="overview" {...play('Tab')}>
          Overview
        </Tabs.Tab>
        <Tabs.Tab className="tab" value="projects" {...play('Tab')}>
          Projects
        </Tabs.Tab>
        <Tabs.Tab className="tab" value="billing" disabled {...play('Tab')}>
          Billing
        </Tabs.Tab>
        <Tabs.Tab className="tab" value="account" {...play('Tab')}>
          Account
        </Tabs.Tab>
        <Tabs.Indicator className="tabs-indicator" {...play('Indicator')} />
      </Tabs.List>
      <Tabs.Panel className="tabs-panel" value="overview" {...play('Panel')}>
        Workspace stats and activity.
      </Tabs.Panel>
      <Tabs.Panel className="tabs-panel" value="projects" {...play('Panel')}>
        Milestones and deadlines.
      </Tabs.Panel>
      <Tabs.Panel className="tabs-panel" value="billing" {...play('Panel')}>
        Invoices and plans.
      </Tabs.Panel>
      <Tabs.Panel className="tabs-panel" value="account" {...play('Panel')}>
        Profile and preferences.
      </Tabs.Panel>
    </Tabs.Root>
  )
}
