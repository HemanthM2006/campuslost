import {
  Backpack,
  BookOpen,
  Calculator,
  Glasses,
  GlassWater,
  Headphones,
  IdCard,
  KeyRound,
  Laptop,
  Package,
  Plug,
  Shirt,
  Smartphone,
  Umbrella,
  Wallet,
  Watch,
} from 'lucide-react';

const CATEGORY_TINTS = {
  'id-card': 'slate',
  wallet: 'slate',
  phone: 'slate',
  keys: 'slate',
  laptop: 'slate',
  umbrella: 'blue',
  spectacles: 'blue',
  'watch-jewellery': 'blue',
  'water-bottle': 'teal',
  clothing: 'teal',
  'books-notes': 'amber',
  bag: 'amber',
  earphones: 'sage',
  charger: 'sage',
  calculator: 'sage',
  other: 'sage',
};

export function getCategoryTint(category, isSensitive = false) {
  if (isSensitive) return 'slate';
  return CATEGORY_TINTS[category] || 'sage';
}

export function CategoryIcon({ category, size = 20 }) {
  const props = { size, strokeWidth: 1.75, 'aria-hidden': true };

  switch (category) {
    case 'id-card':
      return <IdCard {...props} />;
    case 'wallet':
      return <Wallet {...props} />;
    case 'phone':
      return <Smartphone {...props} />;
    case 'keys':
      return <KeyRound {...props} />;
    case 'laptop':
      return <Laptop {...props} />;
    case 'earphones':
      return <Headphones {...props} />;
    case 'charger':
      return <Plug {...props} />;
    case 'calculator':
      return <Calculator {...props} />;
    case 'water-bottle':
      return <GlassWater {...props} />;
    case 'bag':
      return <Backpack {...props} />;
    case 'books-notes':
      return <BookOpen {...props} />;
    case 'umbrella':
      return <Umbrella {...props} />;
    case 'watch-jewellery':
      return <Watch {...props} />;
    case 'clothing':
      return <Shirt {...props} />;
    case 'spectacles':
      return <Glasses {...props} />;
    default:
      return <Package {...props} />;
  }
}
