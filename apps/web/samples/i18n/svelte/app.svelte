<script lang="ts">
  import { Link, Outlet } from "@hamur/adapter-svelte"
  import { useI18n } from "@hamur/i18n/svelte"

  const { locale, switchLocalePath, t } = useI18n()
</script>

<div>
  <h1>{t("home.title")}</h1>
  <nav>
    {#each locale.locales as item (item.code)}
      <Link to={switchLocalePath(item.code)}>{item.name}</Link>
    {/each}
  </nav>
  <Outlet />
</div>
