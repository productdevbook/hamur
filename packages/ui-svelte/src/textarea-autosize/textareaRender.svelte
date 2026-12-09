<script lang="ts" module>
  import { BROWSER } from 'esm-env'

  export { textarea }
</script>

<!-- The server writes only a `value` outside the spread as the text. -->
{#snippet textarea({ children: _, value, defaultValue, ...props }: Record<string, any>)}<textarea
    {...props}
    {...(BROWSER ? { defaultValue } : {})}
    value={BROWSER ? value : (value ?? defaultValue)}
  ></textarea>{/snippet}
