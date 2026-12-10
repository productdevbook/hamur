import { Button } from '@hamur/ui/react/button'
import { Toaster, toast } from '@hamur/ui/react/toast'

export default function ToastDemo() {
  return (
    <>
      <Button
        variant="outline"
        onClick={() =>
          toast.add({
            title: 'Event has been created',
            description: 'Sunday, December 03, 2023 at 9:00 AM',
            actionProps: { children: 'Undo', onClick: () => console.info('Undo') },
          })
        }
      >
        Show Toast
      </Button>
      <Toaster />
    </>
  )
}
