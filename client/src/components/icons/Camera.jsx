export function CameraIcon({ size = 20, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      className={className}
    >
      <path d="M3 7h4l2-3h6l2 3h4v13H3V7z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}
