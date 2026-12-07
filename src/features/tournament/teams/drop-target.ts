export type Rect = { x: number; y: number; w: number; h: number };
/** Where a dragged team lands: a group, and the team under the finger there if any. */
export type DropTarget = { group: number; teamId: string | null };

const inside = (r: Rect | undefined, x: number, y: number) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** The group (other than `from`) under the point, and the team tile under it. Null over the own group or outside every group. */
export function dropTarget(
  groupRects: Rect[], tileRects: Map<string, Rect>, members: string[][], x: number, y: number, from: number,
): DropTarget | null {
  const group = groupRects.findIndex((r) => inside(r, x, y));
  if (group < 0 || group === from) return null;
  return { group, teamId: members[group]?.find((id) => inside(tileRects.get(id), x, y)) ?? null };
}
