import { Loading, createMemo } from "solid-js"

function Late() {
  const value = createMemo(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    throw Object.assign(new Error("late-secret"), {
      status: 503,
      data: { table: "late-table" },
      cause: new Error("late-cause"),
      code: "LATE_CODE",
    })
  })
  return <p>{String(value())}</p>
}

export default function LateResource() {
  return (
    <main>
      <Loading fallback={<p>Loading</p>}>
        <Late />
      </Loading>
    </main>
  )
}
