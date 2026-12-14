import { expect, test } from "bun:test"
import { Link } from "./index.ts"

test("event props of Link are typed for every form of to", () => {
  const dynamic: string = "/x"
  const id = 3
  const literal = <Link to="/x" onClick={(event) => event.preventDefault()} />
  const variable = <Link to={dynamic} onClick={(event) => event.preventDefault()} />
  const template = <Link to={`/x/${id}`} onClick={(event) => event.preventDefault()} />
  const enter = <Link to={dynamic} onMouseEnter={(event) => event.currentTarget.focus()} />
  expect(literal).toBeDefined()
  expect(variable).toBeDefined()
  expect(template).toBeDefined()
  expect(enter).toBeDefined()
})
