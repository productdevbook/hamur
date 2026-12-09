<script lang="ts">
  import { Toast, createToastManager } from '../../../src/toast'
  import ToastList from './ToastList.svelte'

  const manager = createToastManager()
  manager.add({ id: 'saved', title: 'Saved', description: 'Your changes are saved.' })
</script>

<Toast.Provider toastManager={manager}>
  <Toast.Portal>
    <Toast.Viewport>
      <ToastList />
    </Toast.Viewport>
  </Toast.Portal>
  <Toast.Viewport>
    <ToastList />
  </Toast.Viewport>
</Toast.Provider>
