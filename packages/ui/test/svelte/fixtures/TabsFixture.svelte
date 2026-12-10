<script lang="ts">
  import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../svelte/tabs'

  let {
    orientation,
    variant,
  }: { orientation?: 'horizontal' | 'vertical'; variant?: 'default' | 'line' } = $props()
</script>

<Tabs defaultValue="account" {orientation}>
  <TabsList {variant}>
    <TabsTrigger value="account">Account</TabsTrigger>
    <TabsTrigger value="password">Password</TabsTrigger>
  </TabsList>
  <TabsContent value="account">Account settings</TabsContent>
  <TabsContent value="password">Password settings</TabsContent>
</Tabs>
