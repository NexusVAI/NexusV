// Whitelist the public group fields at both catalog boundaries. Never infer members from IDs.
export function publicModelGroup(group) {
  const text = (value) => typeof value === 'string' ? value.trim() : '';
  const id = text(group?.id);
  if (!id) return undefined;
  const label = text(group.label);
  return {
    id,
    variant: text(group.variant),
    rank: Number.isFinite(group.rank) ? group.rank : 0,
    ...(label ? { label } : {}),
  };
}
