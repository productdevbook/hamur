import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-tabs class="tabs" id="workspace">
  <hamur-tabs-list class="tabs-list" aria-label="Workspace">
    <hamur-tabs-tab data-value="overview"><button class="tab">Overview</button></hamur-tabs-tab>
    <hamur-tabs-tab data-value="projects"><button class="tab">Projects</button></hamur-tabs-tab>
    <hamur-tabs-tab data-value="billing" disabled
      ><button class="tab">Billing</button></hamur-tabs-tab
    >
    <hamur-tabs-tab data-value="account"><button class="tab">Account</button></hamur-tabs-tab>
    <hamur-tabs-indicator class="tabs-indicator"></hamur-tabs-indicator>
  </hamur-tabs-list>
  <hamur-tabs-panel class="tabs-panel" data-value="overview"
    >Workspace stats and activity.</hamur-tabs-panel
  >
  <hamur-tabs-panel class="tabs-panel" data-value="projects"
    >Milestones and deadlines.</hamur-tabs-panel
  >
  <hamur-tabs-panel class="tabs-panel" data-value="billing">Invoices and plans.</hamur-tabs-panel>
  <hamur-tabs-panel class="tabs-panel" data-value="account"
    >Profile and preferences.</hamur-tabs-panel
  >
</hamur-tabs>

<style>
  hamur-tabs,
  hamur-tabs-panel {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/tabs')
      const document = webDocument(el)

      // A tab's, a panel's and the root's value can be any value, so it is a property.
      for (const part of document.querySelectorAll('hamur-tabs-tab, hamur-tabs-panel'))
        part.value = part.dataset.value
      document.querySelector('#workspace').value = 'overview'
    })()
  },
})
