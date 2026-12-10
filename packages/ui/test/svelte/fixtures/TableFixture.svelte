<script lang="ts">
  import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
  } from '../../../svelte/table'
</script>

<Table class="mt-7">
  <TableCaption class="mt-7">Invoices</TableCaption>
  <TableHeader class="mt-7">
    <TableRow class="mt-7">
      <TableHead class="mt-7">Invoice</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody class="mt-7">
    <TableRow>
      <TableCell class="mt-7">INV001</TableCell>
    </TableRow>
  </TableBody>
  <TableFooter class="mt-7">
    <TableRow>
      <TableCell>Total</TableCell>
    </TableRow>
  </TableFooter>
</Table>
