<script lang="ts">
  import { useI18n } from "../svelte.ts"

  const { t, locale, localePath, switchLocalePath } = useI18n()
  const text = $derived(
    [
      t("home.hello", { name: "Ada" }),
      locale.code,
      locale.language,
      locale.dir,
      locale.locales.length,
      localePath("/about"),
      switchLocalePath("ar"),
    ].join("|"),
  )
</script>

<p>{text}</p>
