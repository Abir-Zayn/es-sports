import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChartColumn from 'lucide-react-native/icons/chart-column';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import ListOrdered from 'lucide-react-native/icons/list-ordered';
import Trophy from 'lucide-react-native/icons/trophy';
import Users from 'lucide-react-native/icons/users';

export const tournamentSections = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'matches', label: 'Matches', icon: CalendarDays },
  { id: 'table', label: 'Table', icon: ListOrdered },
  { id: 'knockout', label: 'Knockout', icon: Trophy },
  { id: 'stats', label: 'Stats', icon: ChartColumn },
  { id: 'teams', label: 'Groups', icon: Users },
] as const;

export type TournamentSectionId = (typeof tournamentSections)[number]['id'];
