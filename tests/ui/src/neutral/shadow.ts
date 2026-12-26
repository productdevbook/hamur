import { onTestFinished } from 'vitest'

export function shadowContainer() {
  const host = document.createElement('div')
  document.body.append(host)
  onTestFinished(() => host.remove())
  const shadow = host.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  shadow.append(container)
  return { shadow, container }
}
