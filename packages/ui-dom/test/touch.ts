/** Real touches of one finger at points of the test frame, sent through Chromium's own protocol. */
export async function createTouch() {
  const { cdp } = await import('vitest/browser')
  const session = cdp() as unknown as {
    send(method: string, params: object): Promise<unknown>
  }
  const send = (type: string, touchPoints: object[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const inPage = (x: number, y: number) => {
    const frame = window.frameElement!.getBoundingClientRect()
    const scale = frame.width / window.innerWidth
    return { x: frame.left + x * scale, y: frame.top + y * scale }
  }
  let last: { x: number; y: number } | null = null
  return {
    async start(x: number, y: number) {
      last = { x, y }
      await send('touchStart', [inPage(x, y)])
    },
    /** Moves in steps, as a finger does. */
    async move(x: number, y: number, steps = 10) {
      const from = last!
      for (let step = 1; step <= steps; step += 1) {
        const share = step / steps
        await send('touchMove', [
          inPage(from.x + (x - from.x) * share, from.y + (y - from.y) * share),
        ])
      }
      last = { x, y }
    },
    async end() {
      last = null
      await send('touchEnd', [])
    },
    async reset() {
      if (last) await send('touchCancel', [])
      last = null
    },
  }
}
