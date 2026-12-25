const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const TARGET = new RegExp(`^(?:essports://|https://(?:www\\.)?essportsbd\\.com/|/)(match/${UUID}|scorer/${UUID}|invitations)/?(?:[?#].*)?$`, 'i');

export type LinkTarget = `/match/${string}` | `/scorer/${string}` | '/invitations';

/** The screen a shared link asks for. Null for every other link, so nothing else can be opened through it. */
export function linkTargetOf(link: string): LinkTarget | null {
  const path = TARGET.exec(link)?.[1];
  return path ? (`/${path.toLowerCase()}` as LinkTarget) : null;
}

let pending: LinkTarget | null = null;

/** Keeps a link opened while signed out, so logging in continues to it. Forgotten when the app closes. */
export function savePendingLink(target: LinkTarget): void {
  pending = target;
}

/** The kept link, once. */
export function takePendingLink(): LinkTarget | null {
  const target = pending;
  pending = null;
  return target;
}
