<script lang="ts">
  import { BottomNavigation } from '../../../src/bottom-navigation'
</script>

<BottomNavigation.Root aria-label="Main">
  <BottomNavigation.List>
    <BottomNavigation.Item>
      <BottomNavigation.Link href="#home" active>
        <BottomNavigation.Icon>*</BottomNavigation.Icon>
        <BottomNavigation.Label>Home</BottomNavigation.Label>
      </BottomNavigation.Link>
    </BottomNavigation.Item>
    <BottomNavigation.Item>
      <BottomNavigation.Link href="#inbox">
        <BottomNavigation.Icon>*</BottomNavigation.Icon>
        <BottomNavigation.Label>Inbox</BottomNavigation.Label>
        <BottomNavigation.Badge>3</BottomNavigation.Badge>
      </BottomNavigation.Link>
    </BottomNavigation.Item>
    <BottomNavigation.Item>
      <BottomNavigation.Link href="#profile">
        <BottomNavigation.Icon>*</BottomNavigation.Icon>
        <BottomNavigation.Label>Profile</BottomNavigation.Label>
      </BottomNavigation.Link>
    </BottomNavigation.Item>
  </BottomNavigation.List>
</BottomNavigation.Root>
