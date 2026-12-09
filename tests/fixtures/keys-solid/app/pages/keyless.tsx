import { useAsyncData, useLazyAsyncData, useState } from "@hamur/adapter-solid"

const thrown = (call: () => unknown): string => {
  try {
    call()
    return ""
  } catch (error) {
    const { code, text } = error as Error & { code: string; text: string }
    return `${code} ${text}`
  }
}

export default function Keyless() {
  // @ts-expect-error useState takes a key first
  const state = thrown(() => useState(() => 1))
  // @ts-expect-error a plain function needs a key first
  const data = thrown(() => useAsyncData(async () => 1))
  // @ts-expect-error a plain function needs a key first
  const lazy = thrown(() => useLazyAsyncData(async () => 1))
  return (
    <main>
      <p id="state">{state}</p>
      <p id="data">{data}</p>
      <p id="lazy">{lazy}</p>
    </main>
  )
}
