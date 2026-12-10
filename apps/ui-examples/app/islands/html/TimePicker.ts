import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Start time</label></hamur-field-label>
  <hamur-popover id="picker">
    <hamur-time-field
      id="start"
      class="date-field date-picker-control"
      locale="en-US"
      today="2026-11-07"
      hour-cycle="12"
    >
      <hamur-time-field-input class="date-field-input"></hamur-time-field-input>
      <hamur-popover-trigger
        ><button type="button" class="date-picker-trigger" aria-label="Choose a time">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
          </svg></button
      ></hamur-popover-trigger>
    </hamur-time-field>
    <hamur-popover-portal>
      <hamur-popover-positioner side-offset="8">
        <hamur-popover-popup class="popover time-picker-popup" aria-label="Choose a time">
          <hamur-listbox
            id="times"
            class="listbox time-picker-list"
            aria-label="Times"
          ></hamur-listbox>
        </hamur-popover-popup>
      </hamur-popover-positioner>
    </hamur-popover-portal>
  </hamur-popover>
  <p class="muted">Value: <span id="start-value">none</span></p>
</hamur-field>

<style>
  hamur-popover-popup,
  hamur-listbox,
  hamur-listbox-item,
  hamur-listbox-item-text {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/listbox')
      await import('@hamur/ui-web/popover')
      await import('@hamur/ui-web/time-field')
      const document = webDocument(el)

      const picker = document.querySelector('#picker')
      const field = document.querySelector('#start')
      const list = document.querySelector('#times')
      const output = document.querySelector('#start-value')

      const pad = (number: number) => String(number).padStart(2, '0')
      for (let index = 0; index < 96; index++) {
        const hour = Math.floor(index / 4)
        const minute = (index % 4) * 15
        const label = `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? 'AM' : 'PM'}`
        list.insertAdjacentHTML(
          'beforeend',
          `<hamur-listbox-item class="listbox-item" value="${pad(hour)}:${pad(minute)}">
              <hamur-listbox-item-indicator class="listbox-item-indicator">✓</hamur-listbox-item-indicator>
              <hamur-listbox-item-text class="listbox-item-text">${label}</hamur-listbox-item-text>
            </hamur-listbox-item>`,
        )
      }

      const show = (value: string | null) => {
        output.textContent = value ?? 'none'
      }
      field.value = '09:30'
      list.value = '09:30'
      show('09:30')
      picker.open = false

      picker.addEventListener('openchange', (event) => {
        picker.open = event.detail.value
      })
      field.addEventListener('valuechange', (event) => {
        list.value = event.detail.value
        show(event.detail.value)
      })
      list.addEventListener('valuechange', (event) => {
        field.value = event.detail.value
        show(event.detail.value)
        picker.open = false
      })
      list.addEventListener('click', (event) => {
        if (event.target.closest('hamur-listbox-item')) picker.open = false
      })
      list.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') picker.open = false
      })
    })()
  },
})
