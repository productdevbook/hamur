import { Link, useLinkStatus } from "../index.ts"

function Status() {
  const status = useLinkStatus()
  return <i>{`${Object.keys(status).join()} ${status.pending()}`}</i>
}

export default function LinkStatusLinks() {
  return (
    <>
      <Link to="/a">
        <Status />
      </Link>
      <Link to="/b">
        <Status />
      </Link>
      <Status />
    </>
  )
}
