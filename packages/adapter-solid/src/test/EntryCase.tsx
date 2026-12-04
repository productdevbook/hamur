import { callOnce, clearState, useAsyncDataEntry, useState } from "../index.ts"

export const probe: { write: (data: number[]) => void; calls: string[] } = { write: () => {}, calls: [] }

export function Entry() {
  const entry = useAsyncDataEntry<number[]>("todos")
  probe.write = entry.setData
  const missing = useAsyncDataEntry("none")
  return <p>{`${JSON.stringify(entry.data())}|${String(missing.data())}`}</p>
}

export function Cleared() {
  const [, set] = useState("count", () => 0)
  set(5)
  clearState("count")
  return <p>x</p>
}

export function Once() {
  void callOnce("k", () => void probe.calls.push("a"))
  void callOnce("k", () => void probe.calls.push("b"))
  return <p>x</p>
}
