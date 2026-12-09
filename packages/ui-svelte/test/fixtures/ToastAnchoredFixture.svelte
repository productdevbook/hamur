<script lang="ts">
  import { Toast } from '../../src/toast'
  import ToastAnchoredList from './ToastAnchoredList.svelte'

  let { toastManager }: { toastManager?: any } = $props()
</script>

<Toast.Provider {toastManager} timeout={0}>
  <Toast.Viewport data-testid="viewport">
    <ToastAnchoredList />
  </Toast.Viewport>
</Toast.Provider>
