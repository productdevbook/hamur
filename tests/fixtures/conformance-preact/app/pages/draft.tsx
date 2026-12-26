import { useAction, useAsyncData, useAsyncDataEntry, useCookie, useState } from "@hamur/adapter-preact"
import { useState as useLocal, useLayoutEffect } from "preact/hooks"
import { pickKeyless } from "#server"

export default function Draft() {
  const [id, select] = useLocal("first")
  const [draft] = useState(id, id)
  const [cookie] = useCookie(id, { default: () => id })
  useAsyncData("first", async () => "first")
  useAsyncData("second", async () => "second")
  const entry = useAsyncDataEntry<string>(id)

  const action = useAction(pickKeyless, { instance: id, initial: { which: id } })
  const [seen, record] = useLocal("")
  useLayoutEffect(() => record([draft, cookie, entry.data, action.state?.which].join(" ")), [id])
  return (
    <main>
      <button
        onClick={() => {
          select("second")
        }}
      >
        Next draft
      </button>
      <p>{seen}</p>
    </main>
  )
}
