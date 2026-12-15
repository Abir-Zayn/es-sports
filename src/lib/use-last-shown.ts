import { useState } from 'react';

/** The value, or the last one that was not null, so what it describes can still be drawn while it animates out. */
export function useLastShown<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
