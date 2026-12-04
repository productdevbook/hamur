<script lang="ts">
  import { onMount } from "svelte"
  import { useI18n } from "../svelte.ts"
  import { mounts, texts } from "./svelte-log.ts"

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
  onMount(() => void mounts.push(1))
  $effect(() => void texts.push(text))
</script>
