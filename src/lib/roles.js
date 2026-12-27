export const ROLES = ['owner', 'admin', 'storekeeper', 'supervisor', 'technician', 'helper'];

export const ROLE_LABEL = {
  owner: 'Owner',
  admin: 'Admin',
  storekeeper: 'Storekeeper',
  supervisor: 'Supervisor',
  technician: 'Technician',
  helper: 'Helper',
};

export const PERSON_LABEL = { staff: 'Staff', trainee: 'Trainee', freelancer: 'Freelancer' };

const STORE = ['owner', 'admin', 'storekeeper', 'supervisor'];

export const NAV = [
  { href: '/home', label: 'Home', roles: ROLES },
  { href: '/requests', label: 'My requests', roles: ['technician', 'helper'] },
  { href: '/approvals', label: 'Approvals', roles: STORE },
  { href: '/stock', label: 'Stock', roles: STORE },
  { href: '/stock/documents', label: 'Documents', roles: STORE },
  { href: '/materials', label: 'Materials', roles: STORE },
  { href: '/suppliers', label: 'Suppliers', roles: STORE },
  { href: '/lists', label: 'Setup lists', roles: ['owner', 'admin', 'storekeeper'] },
  { href: '/admin/users', label: 'People', roles: ['owner', 'admin'] },
  { href: '/settings', label: 'Settings', roles: ['owner', 'admin'] },
  { href: '/audit', label: 'Audit log', roles: ['owner', 'admin', 'supervisor'] },
];

// 'active' | 'pending' | 'disabled' | 'expired'
export function accessState(p) {
  if (p.status === 'disabled') return 'disabled';
  if (p.status === 'pending') return 'pending';
  const today = new Date().toISOString().slice(0, 10);
  if (p.access_end_date && p.access_end_date < today) return 'expired';
  return 'active';
}