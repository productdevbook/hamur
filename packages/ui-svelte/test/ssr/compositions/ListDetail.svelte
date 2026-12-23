<script lang="ts">
  import { ListDetail } from '../../../src/list-detail'
</script>

<ListDetail.Root defaultValue="a">
  <ListDetail.List>
    <ListDetail.Item value="a">First</ListDetail.Item>
    <ListDetail.Item value="b" disabled>Second</ListDetail.Item>
  </ListDetail.List>
  <ListDetail.Detail>
    <ListDetail.Back>Back</ListDetail.Back>
    <ListDetail.Title>Subject</ListDetail.Title>
    <ListDetail.Empty>Nothing open</ListDetail.Empty>
  </ListDetail.Detail>
</ListDetail.Root>
