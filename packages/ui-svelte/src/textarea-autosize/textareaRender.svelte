<script lang="ts" module>
  import { textareaContent } from '@hamur/ui-dom/primitive/attributes'
  import { BROWSER } from 'esm-env'

  export { textarea }
</script>

{#snippet textarea({ children: _, value, defaultValue, ...props }: Record<string, any>)}<textarea
    {...props}
    {...(BROWSER ? { defaultValue } : {})}
    value={BROWSER ? value : textareaContent(value ?? defaultValue)}
  ></textarea>{/snippet}
