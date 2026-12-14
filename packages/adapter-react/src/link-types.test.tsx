import { expect, test } from "bun:test"
import { Link } from "./index.ts"

test("event props of Link are typed for every form of to", () => {
  const dynamic: string = "/x"
  const id = 3
  const elements = [
    <Link to="/x" onClick={(event) => event.preventDefault()} />,
    <Link to={dynamic} onClick={(event) => event.preventDefault()} />,
    <Link to={`/x/${id}`} onClick={(event) => event.preventDefault()} />,
    <Link to={dynamic} onMouseEnter={(event) => event.currentTarget.focus()} />,
  ]
  expect(elements).toHaveLength(4)
})
