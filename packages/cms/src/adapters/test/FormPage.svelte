<script lang="ts">
  import CmsComments from "../CmsComments.svelte"
  import CmsForm from "../CmsForm.svelte"
  import { COMMENTS_PROPS, NO_COMMENTS, PROPS } from "./support.ts"
</script>

<main><CmsForm {...PROPS} /></main><footer><CmsForm form="gone" /></footer>
<section><CmsComments {...COMMENTS_PROPS} /></section><aside><CmsComments {...NO_COMMENTS} /></aside>
