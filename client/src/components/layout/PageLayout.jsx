import { useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Footer } from './Footer.jsx';
import { Header } from './Header.jsx';
import { HeroContext } from './heroContext.js';
import styles from './PageLayout.module.css';

export function PageLayout() {
  const [hasHero, setHasHero] = useState(true);

  const contextValue = useMemo(() => ({ hasHero, setHasHero }), [hasHero]);

  return (
    <HeroContext.Provider value={contextValue}>
      <div className={styles.shell}>
        <a href="#main" className="skipLink">
          Skip to content
        </a>
        <Header />
        <main id="main" tabIndex={-1} className={styles.mainHero}>
          <Outlet />
        </main>
        <Footer />
      </div>
    </HeroContext.Provider>
  );
}
