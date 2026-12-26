import { defineAgentSuite, LONG_LABEL } from '../../../tests/ui/src/agent'
import '../src/field/index'
import '../src/switch/index'
import '../src/popover/index'

const flush = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

defineAgentSuite('Web Components', {
  flush,
  async mount(callbacks) {
    const container = document.createElement('div')
    container.innerHTML = `
      <hamur-field>
        <hamur-field-label><label>Email updates</label></hamur-field-label>
        <hamur-switch></hamur-switch>
      </hamur-field>
      <hamur-switch aria-label="Locked" disabled></hamur-switch>
      <div data-agent-secret><hamur-switch aria-label="Two-factor" checked></hamur-switch></div>
      <div data-agent-hidden><hamur-switch aria-label="Internal flag"></hamur-switch></div>
      <div data-agent-confirm="Deletes every message"><hamur-switch aria-label="Purge inbox"></hamur-switch></div>
      <div data-agent-hiden><hamur-switch aria-label="Misspelled"></hamur-switch></div>
      <hamur-switch aria-label="Twin"></hamur-switch>
      <hamur-switch aria-label="Twin"></hamur-switch>
      <hamur-switch aria-label="${LONG_LABEL}"></hamur-switch>
      <hamur-popover>
        <hamur-popover-trigger><button>Settings</button></hamur-popover-trigger>
        <hamur-popover-portal><hamur-popover-positioner><hamur-popover-popup aria-label="Settings panel">
          <hamur-switch aria-label="Dark mode"></hamur-switch>
          <hamur-popover-close><button>Close</button></hamur-popover-close>
        </hamur-popover-popup></hamur-popover-positioner></hamur-popover-portal>
      </hamur-popover>`
    container.querySelector('hamur-switch')!.addEventListener('checkedchange', (event) => {
      const { value, details } = (event as CustomEvent).detail
      callbacks.onCheckedChange(value, details)
    })
    container.querySelector('hamur-popover')!.addEventListener('openchange', (event) => {
      const { value, details } = (event as CustomEvent).detail
      callbacks.onOpenChange(value, details)
    })
    document.body.append(container)
    await flush()
    return {
      container,
      async unmount() {
        container.remove()
        await flush()
      },
    }
  },
})
