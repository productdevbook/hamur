import { useAsyncData, useId } from "@hamur/adapter-react"

function Field({ label }: { label: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} />
    </div>
  )
}

function Shared() {
  useAsyncData("ids-data", async () => "Ada")
  return <Field label="Shared" />
}

export default function IdsDataPage() {
  const { data } = useAsyncData("ids-data", async () => "Ada")
  return (
    <main>
      <h1>Ids</h1>
      <p>{`Data: ${data}`}</p>
      <Field label="Own" />
      <Shared />
    </main>
  )
}
