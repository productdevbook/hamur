import { Button } from '@hamur/ui/solid/button'
import {
  Form,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@hamur/ui/solid/form'
import { Input } from '@hamur/ui/solid/input'
import { createSignal } from 'solid-js'

// Stands in for a server action: "admin" is taken.
async function register(username: string): Promise<Record<string, string>> {
  return username === 'admin' ? { username: 'That username is taken.' } : {}
}

export default function FormDemo() {
  const [errors, setErrors] = createSignal<Record<string, string>>({})

  return (
    <Form
      class="flex w-72 flex-col gap-4"
      errors={errors()}
      onFormSubmit={async (values) => setErrors(await register(String(values.username)))}
    >
      <FormField
        name="username"
        validate={(value) => (String(value ?? '').length < 3 ? 'Use at least 3 characters.' : null)}
        render={(props) => <FormItem {...props} />}
      >
        <FormLabel>Username</FormLabel>
        <Input placeholder="admin" />
        <FormDescription>Your public display name.</FormDescription>
        <FormMessage />
      </FormField>
      <Button type="submit" class="self-start">
        Create account
      </Button>
    </Form>
  )
}
