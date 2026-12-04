import { Link } from "../index.ts"

export const built = { count: 0 }

function Child() {
  built.count++
  return <i>child</i>
}

export default function LinkChildOnce() {
  return (
    <Link to="/a">
      <Child />
    </Link>
  )
}
