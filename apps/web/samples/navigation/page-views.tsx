import { onAfterNavigate, Outlet } from "@hamur/adapter-react"

export default function App() {
  onAfterNavigate((navigation) => console.log("page view", navigation.to?.path))
  return <Outlet />
}
