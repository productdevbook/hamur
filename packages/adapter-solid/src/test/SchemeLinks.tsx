import { Link } from "../index.ts"

export default function SchemeLinks() {
  return (
    <>
      <Link to={"javascript:alert(1)" as string}>X</Link>
      <Link to="mailto:a@b.c">M</Link>
    </>
  )
}
