import { Component } from "@angular/core"
import { Tabs } from "@hamur/ui-angular/tabs"

@Component({
  selector: "tabs-example",
  imports: [Tabs],
  template: `
    <div hamurTabsRoot class="tabs" defaultValue="overview">
      <div hamurTabsList class="tabs-list" aria-label="Workspace">
        <button hamurTabsTab class="tab" value="overview">Overview</button>
        <button hamurTabsTab class="tab" value="projects">Projects</button>
        <button hamurTabsTab class="tab" value="billing" [disabled]="true">Billing</button>
        <button hamurTabsTab class="tab" value="account">Account</button>
        <span hamurTabsIndicator class="tabs-indicator"></span>
      </div>
      <div hamurTabsPanel class="tabs-panel" value="overview">Workspace stats and activity.</div>
      <div hamurTabsPanel class="tabs-panel" value="projects">Milestones and deadlines.</div>
      <div hamurTabsPanel class="tabs-panel" value="billing">Invoices and plans.</div>
      <div hamurTabsPanel class="tabs-panel" value="account">Profile and preferences.</div>
    </div>
  `,
})
export default class Example {}
