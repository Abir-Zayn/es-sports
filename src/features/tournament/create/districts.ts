/**
 * The districts organizers can host in, in the order the product lists them.
 * The tournament location is picked from this list — never typed.
 * Values are plain strings so older drafts and rows with other cities still load.
 */
export const BANGLADESH_DISTRICTS = [
  'Chittagong', 'Dhaka', "Cox's Bazar", 'Sylhet', 'Barishal', 'Cumilla',
  'Kushtia', 'Rajshahi', 'Khulna', 'Rangpur', 'Dinajpur', 'Faridpur',
] as const;

export type District = (typeof BANGLADESH_DISTRICTS)[number];

/** Districts as picker options, ready for SelectionField. */
export const districtOptions = BANGLADESH_DISTRICTS.map((d) => ({ value: d, label: d }));
