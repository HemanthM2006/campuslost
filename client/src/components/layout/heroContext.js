import { createContext, useContext } from 'react';

export const HeroContext = createContext({
  hasHero: true,
  setHasHero: () => {},
});

export function useHero() {
  return useContext(HeroContext);
}
