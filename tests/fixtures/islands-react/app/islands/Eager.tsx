import { useId, useState } from "react"

export default function Eager({ label }: { label: string }) {
  const id = useId()
  const [count, setCount] = useState(0)
  return (
    <button
      type="button"
      id="eager"
      data-render-id={id}
      onClick={(event) => {
        event.currentTarget.dataset.clickId = id
        setCount(count + 1)
      }}
    >
      {`${label} ${count}`}
    </button>
  )
}
