<script module>
  import { auth } from "@hamur/auth/route-middleware"

  export const meta = { middleware: [auth] }
</script>

<main>
  <h1>Admin</h1>
</main>
