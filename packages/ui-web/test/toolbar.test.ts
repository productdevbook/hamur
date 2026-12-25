import { afterEach, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/direction-provider'
import '../src/toolbar'

afterEach(() => {
  document.body.innerHTML = ''
})

it('follows changes to the direction provider while mounted', async () => {
  document.body.innerHTML = `<hamur-direction-provider direction="ltr"><hamur-toolbar>
    <hamur-toolbar-button><button>One</button></hamur-toolbar-button>
    <hamur-toolbar-button><button>Two</button></hamur-toolbar-button>
    <hamur-toolbar-button><button>Three</button></hamur-toolbar-button>
  </hamur-toolbar></hamur-direction-provider>`
  await new Promise((resolve) => setTimeout(resolve))
  const buttons = document.querySelectorAll('button')
  buttons[1].focus()
  document.querySelector('hamur-direction-provider')!.setAttribute('direction', 'rtl')
  await userEvent.keyboard('{ArrowLeft}')
  expect(document.activeElement).toBe(buttons[2])
})
