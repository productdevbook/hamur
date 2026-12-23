import { expect, it } from 'vitest'

const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

it('takes in the fields that upgraded before the Form', async () => {
  document.body.innerHTML =
    '<hamur-form><form><hamur-field name="slug"><hamur-input><input value="a" /></hamur-input>' +
    '<hamur-field-error></hamur-field-error></hamur-field></form></hamur-form>'
  await import('../src/field/index')
  await import('../src/input/index')
  await tick()
  await import('../src/form/index')
  await tick()
  const root = document.querySelector('hamur-form') as HTMLElement & { submitAction?: unknown }
  const sent: unknown[] = []
  root.submitAction = async (values: unknown) => {
    sent.push(values)
    return { errors: { slug: 'Taken' } }
  }
  await tick()
  document.querySelector('form')!.requestSubmit()
  await tick()
  expect(sent).toEqual([{ slug: 'a' }])
  expect(document.querySelector('hamur-field-error')!.textContent).toBe('Taken')
  document.body.innerHTML = ''
})
