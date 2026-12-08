export const CATEGORIES = [
  { id: 'id-card', label: 'ID card', sensitive: true },
  { id: 'wallet', label: 'Wallet', sensitive: true },
  { id: 'phone', label: 'Phone', sensitive: true },
  { id: 'keys', label: 'Keys', sensitive: true },
  { id: 'laptop', label: 'Laptop', sensitive: true },
  { id: 'earphones', label: 'Earphones', sensitive: false },
  { id: 'charger', label: 'Charger', sensitive: false },
  { id: 'calculator', label: 'Calculator', sensitive: false },
  { id: 'water-bottle', label: 'Water bottle', sensitive: false },
  { id: 'bag', label: 'Bag', sensitive: false },
  { id: 'books-notes', label: 'Books & notes', sensitive: false },
  { id: 'umbrella', label: 'Umbrella', sensitive: false },
  { id: 'watch-jewellery', label: 'Watch & jewellery', sensitive: false },
  { id: 'clothing', label: 'Clothing', sensitive: false },
  { id: 'spectacles', label: 'Spectacles', sensitive: false },
  { id: 'other', label: 'Other', sensitive: false },
];

export const ZONES = [
  {
    id: 'front-gate',
    label: 'Front gate',
    indoor: false,
    adjacent: ['two-wheeler-parking', 'four-wheeler-parking'],
  },
  {
    id: 'back-gate',
    label: 'Back gate',
    indoor: false,
    adjacent: ['hostel-mess', 'cricket-ground'],
  },
  {
    id: 'two-wheeler-parking',
    label: '2 wheeler parking',
    indoor: false,
    adjacent: ['front-gate', 'four-wheeler-parking'],
  },
  {
    id: 'four-wheeler-parking',
    label: '4 wheeler parking',
    indoor: false,
    adjacent: ['front-gate', 'two-wheeler-parking'],
  },
  {
    id: 'university-building',
    label: 'Atria University building',
    indoor: true,
    adjacent: ['quadrangle', 'admin-building'],
  },
  {
    id: 'admin-building',
    label: 'Admin building',
    indoor: true,
    adjacent: ['lift-admin', 'exam-section', 'quadrangle'],
  },
  {
    id: 'exam-section',
    label: 'Exam section',
    indoor: true,
    adjacent: ['admin-building'],
  },
  {
    id: 'library',
    label: 'Library',
    indoor: true,
    adjacent: ['admin-building', 'quadrangle'],
  },
  {
    id: 'seminar-hall',
    label: 'Seminar hall',
    indoor: true,
    adjacent: ['quadrangle', 'lift-seminar'],
  },
  {
    id: 'quadrangle',
    label: 'Quadrangle',
    indoor: false,
    adjacent: ['seminar-hall', 'admin-building', 'lift-seminar'],
  },
  {
    id: 'lift-admin',
    label: 'Lift near Admin building',
    indoor: true,
    adjacent: ['admin-building'],
  },
  {
    id: 'lift-seminar',
    label: 'Lift near Seminar hall (Quadrangle)',
    indoor: true,
    adjacent: ['seminar-hall', 'quadrangle'],
  },
  {
    id: 'canteen',
    label: 'Canteen',
    indoor: true,
    adjacent: ['quadrangle'],
  },
  {
    id: 'hostel-mess',
    label: 'Hostel mess',
    indoor: true,
    adjacent: ['back-gate'],
  },
  {
    id: 'cricket-ground',
    label: 'Cricket ground',
    indoor: false,
    adjacent: ['football-turf', 'back-gate'],
  },
  {
    id: 'football-turf',
    label: 'Football turf',
    indoor: false,
    adjacent: ['cricket-ground', 'volleyball-court'],
  },
  {
    id: 'volleyball-court',
    label: 'Volleyball and throwball court',
    indoor: false,
    adjacent: ['football-turf'],
  },
  {
    id: 'ncc-range',
    label: 'NCC firing range',
    indoor: false,
    adjacent: ['cricket-ground'],
  },
  {
    id: 'other',
    label: 'Other (describe in location detail)',
    indoor: false,
    adjacent: [],
  },
];

export const FLOORS = [
  { id: 'basement', label: 'Basement' },
  { id: 'ground', label: 'Ground floor' },
  { id: '1', label: '1st floor' },
  { id: '2', label: '2nd floor' },
  { id: '3', label: '3rd floor' },
  { id: '4', label: '4th floor' },
  { id: '5', label: '5th floor' },
  { id: '6', label: '6th floor' },
];

export const DESK = {
  name: 'Security desk, Admin building',
  hours: 'Mon to Sat, 9:00 to 17:00',
  contactEmail: 'security@campus.edu',
};

const categoryMap = new Map(CATEGORIES.map((c) => [c.id, c]));
const zoneMap = new Map(ZONES.map((z) => [z.id, z]));
const floorMap = new Map(FLOORS.map((f) => [f.id, f]));

export function getCategory(id) {
  return categoryMap.get(id) || null;
}

export function getZone(id) {
  return zoneMap.get(id) || null;
}

export function getFloor(id) {
  return floorMap.get(id) || null;
}

export function isAdjacent(a, b) {
  if (!a || !b || a === b) return false;
  const zoneA = zoneMap.get(a);
  const zoneB = zoneMap.get(b);
  if (!zoneA || !zoneB) return false;
  return zoneA.adjacent.includes(b) || zoneB.adjacent.includes(a);
}

export const campus = {
  CATEGORIES,
  ZONES,
  FLOORS,
  DESK,
  getCategory,
  getZone,
  getFloor,
  isAdjacent,
};
