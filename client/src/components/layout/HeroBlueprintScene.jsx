import { CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { useTilt3d } from '../../hooks/useTilt3d.js';
import styles from './HeroBlueprintScene.module.css';

export function HeroBlueprintScene() {
  const { ref, onPointerMove, onPointerLeave } = useTilt3d(7);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={styles.stage}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div className={styles.stack}>
        <div className={styles.layerBack}>
          <div className={styles.coordBar}>
            <span>ATRIA CAMPUS</span>
            <span className="mono">13.03 N · 77.59 E</span>
          </div>
          <div className={styles.gridLines} />
        </div>

        <div className={styles.layerMid}>
          <div className={styles.cardHeader}>
            <span className={styles.badgeMatched}>Matched pair</span>
            <span className={styles.scorePill}>96%</span>
          </div>

          <div className={styles.pairRow}>
            <div className={styles.miniItem}>
              <span className={styles.dotLost} />
              <div className={styles.miniText}>
                <span className={styles.miniLabel}>Lost</span>
                <span className={styles.miniTitle}>Blue Milton bottle</span>
              </div>
            </div>

            <div className={styles.connector}>
              <span className={styles.connectorLine} />
              <MapPin size={14} strokeWidth={2} className={styles.pinAccent} />
            </div>

            <div className={styles.miniItem}>
              <span className={styles.dotFound} />
              <div className={styles.miniText}>
                <span className={styles.miniLabel}>Found</span>
                <span className={styles.miniTitle}>Library, 3rd floor</span>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.layerFront}>
          <span className={styles.frontIcon}>
            <ShieldCheck size={16} strokeWidth={2} />
          </span>
          <div className={styles.frontCopy}>
            <span className={styles.frontTitle}>4-digit code or Desk ID</span>
            <span className={styles.frontSub}>Verified handover</span>
          </div>
          <CheckCircle2 size={16} strokeWidth={2} className={styles.frontCheck} />
        </div>
      </div>
    </div>
  );
}
