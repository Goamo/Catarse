/** Pure hierarchy rules shared by the Hybrid Layers UI and scene selection. */
export function groupMembers(items, groupId) {
  return items.filter(item => item.userData?.outlinerGroupId === groupId);
}

export function groupChildren(groups, parentId = null) {
  return groups.filter(group => (group.parentId ?? null) === parentId);
}

export function groupDescendantIds(groups, groupId) {
  const result = new Set([groupId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const group of groups) {
      if (!result.has(group.id) && result.has(group.parentId)) {
        result.add(group.id);
        changed = true;
      }
    }
  }
  return result;
}

export function groupAncestors(groups, groupId) {
  const byId = new Map(groups.map(group => [group.id, group]));
  const result = [];
  const seen = new Set();
  let current = byId.get(groupId);
  while (current?.parentId && !seen.has(current.parentId)) {
    seen.add(current.parentId);
    current = byId.get(current.parentId);
    if (current) result.push(current);
  }
  return result;
}

export function applyHierarchyState(groups, items) {
  const byId = new Map(groups.map(group => [group.id, group]));
  for (const item of items) {
    const group = byId.get(item.userData?.outlinerGroupId);
    const ancestors = group ? groupAncestors(groups, group.id) : [];
    const chain = group ? [group, ...ancestors] : [];
    const hidden = chain.some(entry => entry.visible === false);
    const locked = chain.some(entry => entry.locked === true);
    item.userData.outlinerGroupHidden = hidden;
    item.userData.outlinerGroupLocked = locked;
    item.visible = item.userData.outlinerVisible !== false && !hidden;
  }
}

export function applyGroupState(group, items, groups = [group]) {
  if (!group) return;
  applyHierarchyState(groups, items);
}

export function isOutlinerSelectable(item) {
  return Boolean(item && item.visible !== false &&
    !item.userData?.outlinerLocked && !item.userData?.outlinerGroupLocked &&
    !item.userData?.outlinerGroupHidden);
}
