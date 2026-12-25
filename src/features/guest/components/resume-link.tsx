import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { takePendingLink } from '@/lib/incoming-link';

/** After logging in, continues to the shared link that was opened while signed out. */
export function ResumeLink() {
  const router = useRouter();
  // Logging in always lands on Home; opening the link any earlier would be replaced by it.
  const atHome = usePathname() === '/home';
  useEffect(() => {
    const target = atHome ? takePendingLink() : null;
    if (target) router.push(target);
  }, [atHome, router]);
  return null;
}
