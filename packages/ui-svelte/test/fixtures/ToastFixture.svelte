<script lang="ts">
  import { Toast } from '../../src/toast'
  import ToastList from './ToastList.svelte'

  let {
    onReady,
    toastManager,
    timeout = 0,
    limit = 2,
  }: { onReady?: (manager: any) => void; toastManager?: any; timeout?: number; limit?: number } =
    $props()
</script>

<Toast.Provider {limit} {timeout} {toastManager}>
  <Toast.Viewport data-testid="viewport">
    <ToastList {onReady} />
  </Toast.Viewport>
</Toast.Provider>
<button data-testid="outside">Outside</button>
