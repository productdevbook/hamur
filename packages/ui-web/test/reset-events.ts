import { userEvent } from 'vitest/browser'

export function changesOnReset(form: HTMLFormElement, component: string, type = 'valuechange') {
  const values: unknown[] = []
  form.querySelector(`hamur-${component}`)!.addEventListener(type, (event) => {
    values.push((event as CustomEvent).detail.value)
  })
  return values
}

export async function clickReset(form: HTMLFormElement) {
  const button = form.ownerDocument.createElement('button')
  button.type = 'reset'
  form.append(button)
  await userEvent.click(button)
}
