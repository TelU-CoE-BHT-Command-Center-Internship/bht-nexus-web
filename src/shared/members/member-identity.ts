export type NexusMemberId = string;

export function relatedDataHref(pathname: string, memberId: NexusMemberId) {
  return `${pathname}?member=${encodeURIComponent(memberId)}`;
}
