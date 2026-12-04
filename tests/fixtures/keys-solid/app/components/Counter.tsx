import { useState } from "@hamur/adapter-solid"

export function First() {
  const [value] = useState("first", () => 10)
  return <p id="first">{value()}</p>
}

export function Second() {
  const [value] = useState("second", () => 20)
  return <p id="second">{value()}</p>
}
