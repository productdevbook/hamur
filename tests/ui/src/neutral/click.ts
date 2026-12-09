import { act } from '@mui/internal-test-utils'

export async function clickLands(element: HTMLElement) {
  let landed = false
  const listener = (event: Event) => {
    landed = !event.defaultPrevented
    event.preventDefault()
  }
  element.addEventListener('click', listener)
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }),
    )
  })
  element.removeEventListener('click', listener)
  return landed
}
