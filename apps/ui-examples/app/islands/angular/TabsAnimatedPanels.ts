import { Component } from '@angular/core'
import { Tabs } from '@hamur/ui-angular/tabs'

@Component({
  selector: 'tabs-animated-panels-example',
  imports: [Tabs],
  template: `
    <div hamurTabsRoot class="tabs" defaultValue="overview">
      <div hamurTabsList class="tabs-list">
        <button hamurTabsTab class="tab" value="overview">Overview</button>
        <button hamurTabsTab class="tab" value="projects">Projects</button>
        <button hamurTabsTab class="tab" value="account">Account</button>
        <span hamurTabsIndicator class="tabs-indicator"></span>
      </div>
      <div class="tabs-panel-viewport">
        <div hamurTabsPanel class="tabs-panel tabs-panel-slide" value="overview">
          <p>Workspace stats and activity.</p>
        </div>
        <div hamurTabsPanel class="tabs-panel tabs-panel-slide" value="projects">
          <p>Milestones and deadlines.</p>
        </div>
        <div hamurTabsPanel class="tabs-panel tabs-panel-slide" value="account">
          <p>Profile and preferences.</p>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
