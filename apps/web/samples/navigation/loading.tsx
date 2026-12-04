import { LoadingIndicator, Outlet } from "@hamur/adapter-react"

export default function App() {
  return (
    <>
      <LoadingIndicator />
      <Outlet />
    </>
  )
}
