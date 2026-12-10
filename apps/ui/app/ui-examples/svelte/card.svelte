<script lang="ts">
  import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
  } from '#lib/components/ui/card/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
</script>

<Card class="w-80">
  <CardHeader>
    <CardTitle>Weekly report</CardTitle>
    <CardDescription>Sent every Monday at 9:00.</CardDescription>
  </CardHeader>
  <CardContent>
    <p class="text-sm">12 issues closed, 3 opened.</p>
  </CardContent>
  <CardFooter>
    <Button variant="outline" size="sm">Open report</Button>
  </CardFooter>
</Card>
