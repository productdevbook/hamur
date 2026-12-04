import { ClientOnly } from "../index.ts"

export default function Client() {
  return (
    <div>
      <ClientOnly fallback={<i>wait</i>}>
        <b>now</b>
      </ClientOnly>
    </div>
  )
}
