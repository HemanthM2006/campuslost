import {
  ClipboardCheck,
  FileText,
  Flag,
  History,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';

export const ADMIN_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'claims', label: 'Claims', icon: ClipboardCheck },
  { id: 'custody', label: 'Security desk', icon: ShieldCheck },
  { id: 'flags', label: 'Flagged items', icon: Flag },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'activity', label: 'Activity log', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const VALID_ADMIN_SECTIONS = new Set(ADMIN_SECTIONS.map((s) => s.id));
