import { Link, useRoute } from "@hamur/adapter-solid"

export default function K62Settings() {
  const route = useRoute()
  return (
    <main>
      <h1>K62 Settings</h1>
      <p>{`K62 groups: ${route().groups.join(",")}`}</p>
      <p>
        <Link to="/profile">K62 profile</Link>
      </p>
    </main>
  )
}
