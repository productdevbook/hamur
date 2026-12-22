declare module 'vitest/browser' {
  interface BrowserCommands {
    parkPointer: () => Promise<void>
    pressAt: (x: number, y: number, width: number) => Promise<void>
    tapAt: (x: number, y: number, width: number) => Promise<void>
  }
}

/** Parks the real pointer outside the page (`browser-commands.mts`); nothing to do in jsdom or Node. */
export async function parkPointer() {
  if (typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) {
    return
  }
  const { commands } = await import('vitest/browser')
  await commands.parkPointer()
}
