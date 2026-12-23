import { Link, Outlet } from "@hamur/adapter-preact"

export const meta = { layout: false }

export default function Gallery() {
  return (
    <main>
      <h1>Gallery</h1>
      <Link to="/picture/one">Open picture</Link>
      <Outlet name="modal" />
    </main>
  )
}
