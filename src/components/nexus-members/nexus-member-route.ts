export type NexusMemberFilteredPageProps = {
  searchParams: Promise<{ member?: string | string[] }>;
};

const memberPublicIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Member marker from `?member=`; a value that is not a public marker is ignored. */
export async function memberIdFromSearchParams(
  searchParams: NexusMemberFilteredPageProps["searchParams"],
) {
  const { member } = await searchParams;
  const value = Array.isArray(member) ? member[0] : member;
  return value && memberPublicIdPattern.test(value) ? value : undefined;
}
