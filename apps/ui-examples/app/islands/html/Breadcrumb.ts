import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-breadcrumb>
  <hamur-breadcrumb-list class="breadcrumb-list">
    <hamur-breadcrumb-item class="breadcrumb-item">
      <hamur-breadcrumb-link><a class="breadcrumb-link" href="#home">Home</a></hamur-breadcrumb-link>
    </hamur-breadcrumb-item>
    <hamur-breadcrumb-separator class="breadcrumb-separator"></hamur-breadcrumb-separator>
    <hamur-breadcrumb-item class="breadcrumb-item">
      <hamur-breadcrumb-link
        ><a class="breadcrumb-link" href="#components">Components</a></hamur-breadcrumb-link
      >
    </hamur-breadcrumb-item>
    <hamur-breadcrumb-separator class="breadcrumb-separator"></hamur-breadcrumb-separator>
    <hamur-breadcrumb-item class="breadcrumb-item">
      <hamur-breadcrumb-link
        ><a class="breadcrumb-link" href="#navigation">Navigation</a></hamur-breadcrumb-link
      >
    </hamur-breadcrumb-item>
    <hamur-breadcrumb-separator class="breadcrumb-separator"></hamur-breadcrumb-separator>
    <hamur-breadcrumb-item class="breadcrumb-item">
      <hamur-breadcrumb-page class="breadcrumb-page">Breadcrumb</hamur-breadcrumb-page>
    </hamur-breadcrumb-item>
  </hamur-breadcrumb-list>
</hamur-breadcrumb>

<style>
  hamur-breadcrumb,
  hamur-breadcrumb-list {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/breadcrumb')
    })()
  },
})
