<script lang="ts">
  import { Link, Outlet } from "@hamur/adapter-svelte"
  import { useI18n } from "@hamur/i18n/svelte"

  const { switchLocalePath } = useI18n()
</script>

<div>
  <nav>
    <Link to={switchLocalePath("en")} locale="en">English</Link>
    <Link to={switchLocalePath("fr")}>Français</Link>
    <Link to={switchLocalePath("ar")}>العربية</Link>
    <Link to="/about">About us</Link>
  </nav>
  <Outlet />
</div>
