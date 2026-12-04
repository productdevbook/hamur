@id("pallet-owner")
permit (principal is Clerk, action in [Action::"stack", Action::"move"], resource is Pallet)
when { resource.owner == principal };

@id("pallet-heavy")
forbid (principal, action == Action::"move", resource is Pallet)
when { resource.weight > 1000 } unless { principal in Role::"forklift" };
