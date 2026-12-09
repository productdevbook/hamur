permit (principal, action == Action::"view", resource);
permit (principal, action == Action::"update", resource) unless { resource.locked };
