import { useEffect } from 'react';
import { MapBackdrop } from '../ui/MapBackdrop.jsx';
import { useHero } from './heroContext.js';
import styles from './PageHero.module.css';

export function PageHero({ title, subtitle, size = 'sm', eyebrow, aside = null, children }) {
  const { setHasHero } = useHero();

  useEffect(() => {
    setHasHero(true);
    return () => setHasHero(true);
  }, [setHasHero]);

  return (
    <div className={styles.wrapper}>
      <section
        aria-labelledby="page-hero-title"
        className={`${styles.hero} ${size === 'lg' ? styles.lg : styles.sm}`}
      >
        <MapBackdrop variant="hero" />
        <div className={`${styles.inner} ${aside ? styles.innerWithAside : ''}`}>
          <div className={styles.contentCol}>
            {eyebrow && <div className={styles.eyebrow}>{eyebrow}</div>}
            <h1 id="page-hero-title" className={styles.title}>
              {title}
            </h1>
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            {children}
          </div>
          {aside && <div className={styles.asideCol}>{aside}</div>}
        </div>
      </section>
      <div aria-hidden="true" className={styles.bottomFade} />
    </div>
  );
}
