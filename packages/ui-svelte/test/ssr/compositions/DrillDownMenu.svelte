<script lang="ts">
  import { DrillDownMenu } from '../../../src/drill-down-menu'
</script>

<DrillDownMenu.Root aria-label="All departments" defaultPath={['men']}>
  <DrillDownMenu.Viewport>
    <DrillDownMenu.Level id="departments">
      <DrillDownMenu.List>
        <DrillDownMenu.Item>
          <DrillDownMenu.Trigger value="men">Men</DrillDownMenu.Trigger>
        </DrillDownMenu.Item>
        <DrillDownMenu.Item>
          <DrillDownMenu.Link href="#women">Women</DrillDownMenu.Link>
        </DrillDownMenu.Item>
      </DrillDownMenu.List>
    </DrillDownMenu.Level>
    <DrillDownMenu.Level id="departments-men" value="men">
      <DrillDownMenu.Back>All departments</DrillDownMenu.Back>
      <DrillDownMenu.Title>Men</DrillDownMenu.Title>
      <DrillDownMenu.List>
        <DrillDownMenu.Item>
          <DrillDownMenu.Link href="#men" active>All Men</DrillDownMenu.Link>
        </DrillDownMenu.Item>
      </DrillDownMenu.List>
    </DrillDownMenu.Level>
  </DrillDownMenu.Viewport>
</DrillDownMenu.Root>
