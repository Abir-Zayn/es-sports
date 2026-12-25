/** One area of a division, as listed in the database. */
export type Area = { id: number; division: string; name: string };
/** What a form holds while someone picks: the division first, then one of its areas. */
export type PlaceChoice = { division: string; area: Area | null };
