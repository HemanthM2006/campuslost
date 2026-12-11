import styles from './MapBackdrop.module.css';

const CONTOUR_PATHS_A = [
  'M -80 65 C 120 20, 290 115, 510 70 C 710 30, 920 110, 1280 55',
  'M -80 125 C 145 78, 325 168, 545 118 C 750 72, 955 152, 1280 105',
  'M -80 185 C 165 142, 355 215, 585 168 C 795 124, 985 198, 1280 155',
  'M -80 248 C 170 205, 390 268, 625 222 C 835 182, 1020 245, 1280 210',
  'M -80 315 C 195 270, 420 330, 665 282 C 870 242, 1050 302, 1280 268',
  'M -80 380 C 215 340, 455 390, 705 348 C 905 312, 1085 362, 1280 332',
];

const CONTOUR_PATHS_B = [
  'M 90 -35 C 225 45, 290 135, 215 245 C 160 325, 240 400, 355 460',
  'M 210 -35 C 335 42, 390 135, 315 248 C 258 332, 335 405, 455 460',
  'M 680 -35 C 805 35, 925 25, 1010 95 C 1085 158, 1045 255, 945 315 C 855 368, 880 425, 975 460',
  'M 760 -35 C 865 22, 975 18, 1045 80 C 1110 138, 1075 225, 985 278 C 905 326, 930 390, 1025 460',
  'M 845 -35 C 930 14, 1025 12, 1082 65 C 1138 116, 1110 192, 1030 240',
  'M 420 445 C 515 360, 650 355, 760 445',
];

// Positioned in the right half, below the fixed header band so pins never touch the logo or title
const HERO_PINS = [
  { cx: 830, cy: 215, delay: '0s' },
  { cx: 970, cy: 190, delay: '1.3s' },
  { cx: 1100, cy: 248, delay: '2.5s' },
];

const PANEL_PINS = [
  { cx: 700, cy: 210, delay: '0s' },
  { cx: 790, cy: 270, delay: '1.3s' },
  { cx: 640, cy: 315, delay: '2.5s' },
];

export function MapBackdrop({
  variant = 'hero',
  animated = true,
  showPins = true,
  className = '',
}) {
  const isCard = variant === 'card';
  const isSidebar = variant === 'sidebar';
  const animateLayers = animated && !isCard && !isSidebar;
  const pins = variant === 'panel' ? PANEL_PINS : HERO_PINS;

  const opacityA = isSidebar ? 0.035 : isCard ? 0.08 : 0.07;
  const opacityB = isSidebar ? 0.03 : isCard ? 0.07 : 0.075;

  return (
    <div
      aria-hidden="true"
      className={`${styles.root} ${styles[variant] || styles.hero} ${className}`}
    >
      <svg
        viewBox="0 0 1200 420"
        preserveAspectRatio="xMidYMid slice"
        className={styles.svg}
      >
        <g className={animateLayers ? styles.layerA : ''}>
          {CONTOUR_PATHS_A.map((d, idx) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              style={{
                opacity: isSidebar ? opacityA : isCard ? opacityA - idx * 0.01 : opacityA + (idx % 3) * 0.01,
              }}
            />
          ))}
        </g>

        <g className={animateLayers ? styles.layerB : ''}>
          {CONTOUR_PATHS_B.map((d, idx) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              style={{
                opacity: isSidebar ? opacityB : isCard ? opacityB - idx * 0.01 : opacityB + (idx % 3) * 0.01,
              }}
            />
          ))}

          {showPins && !isCard && !isSidebar && (
            <g>
              {pins.map((pin) => (
                <g key={`${pin.cx}-${pin.cy}`} transform={`translate(${pin.cx} ${pin.cy})`}>
                  <circle
                    r="17"
                    className={styles.pinPulseOuter}
                    style={{ animationDelay: pin.delay }}
                  />
                  <circle
                    r="11"
                    className={styles.pinPulse}
                    style={{ animationDelay: pin.delay }}
                  />
                  <circle r="3.5" className={styles.pinDot} />
                </g>
              ))}
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
