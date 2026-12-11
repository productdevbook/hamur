import { Tabs } from '@hamur/ui-solid/tabs'
import { play } from './_play'

export default function TabsExample() {
  return (
    <Tabs.Root class="tabs" defaultValue="overview" {...play('Root')}>
      <Tabs.List class="tabs-list" aria-label="Workspace" {...play('List')}>
        <Tabs.Tab class="tab" value="overview" {...play('Tab')}>
          Overview
        </Tabs.Tab>
        <Tabs.Tab class="tab" value="projects" {...play('Tab')}>
          Projects
        </Tabs.Tab>
        <Tabs.Tab class="tab" value="billing" disabled {...play('Tab')}>
          Billing
        </Tabs.Tab>
        <Tabs.Tab class="tab" value="account" {...play('Tab')}>
          Account
        </Tabs.Tab>
        <Tabs.Indicator class="tabs-indicator" {...play('Indicator')} />
      </Tabs.List>
      <Tabs.Panel class="tabs-panel" value="overview" {...play('Panel')}>
        Workspace stats and activity.
      </Tabs.Panel>
      <Tabs.Panel class="tabs-panel" value="projects" {...play('Panel')}>
        Milestones and deadlines.
      </Tabs.Panel>
      <Tabs.Panel class="tabs-panel" value="billing" {...play('Panel')}>
        Invoices and plans.
      </Tabs.Panel>
      <Tabs.Panel class="tabs-panel" value="account" {...play('Panel')}>
        Profile and preferences.
      </Tabs.Panel>
    </Tabs.Root>
  )
}
