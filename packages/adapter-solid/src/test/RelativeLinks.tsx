import { Link, useResolvedPath } from "../index.ts"

export default function RelativeLinks() {
  const resolved = useResolvedPath("./edit", { relative: "route" })
  return (
    <div>
      <Link to=".." relative="route">
        up
      </Link>
      <Link to="./edit" relative="route">
        edit
      </Link>
      <Link to="./edit">plain</Link>
      <p>{resolved()}</p>
    </div>
  )
}
