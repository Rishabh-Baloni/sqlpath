import type { SVGProps } from 'react';

/** Small original line icons (24 × 24, 1.75 stroke). Decorative: always paired with a text label. */
const PATHS = {
  home: <path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z" />,
  book: <path d="M12 6c-2.5-1.5-5.5-1.5-9 0v13c3.500-1.500 6.500-1.500 9 0 2.500-1.500 5.500-1.500 9 0V6c-3.500-1.500-6.500-1.500-9 0zM12 6v13" />,
  terminal: <path d="M3 5h18v14H3zM7 9.5l3 2.500-3 2.500M13 15h4" />,
  patterns: <path d="M4 4h6v5H4zM14 15h6v5h-6zM4 15h6v5H4zM7 9v6M7 12h10v3" />,
  history: <path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4M12 8v4.500l3 1.800" />,
  mistakes: <path d="M4 7h8M4 17h8M15 6.500l2 2 3.500-3.500M15.500 14.500l5 5M20.500 14.500l-5 5" />,
  bulb: <path d="M9 17h6M10 20.500h4M12 3a6 6 0 0 0-3.500 10.900c.5.4.5 1 .5 1.600h6c0-.600 0-1.200.500-1.600A6 6 0 0 0 12 3z" />,
  route: (
    <>
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="6" r="2" />
      <path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16" />
    </>
  ),
  code: <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />,
  timer: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2M9.5 2.5h5" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5M12 16.5v.01" />
    </>
  ),
  chart: <path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.500l1.200 2.800 3-.8 1 2.900 3 .6-.8 3 2.100 2-2.100 2 .8 3-3 .6-1 2.900-3-.8L12 21.500l-1.200-2.800-3 .8-1-2.900-3-.6.800-3-2.100-2 2.100-2-.8-3 3-.6 1-2.900 3 .8z" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5" />
    </>
  ),
  wrench: <path d="M14.5 6.5a4 4 0 0 0 4.9 4.9L20 12l-8 8a2.1 2.1 0 0 1-3-3l8-8zM14.5 6.5L17 4" />,
  school: <path d="M2 9l10-5 10 5-10 5zM6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5" />,
  flag: <path d="M5 21V4M5 4h12l-2 4 2 4H5" />,
  play: <path d="M7 5l12 7-12 7z" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5v.01" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  archive: <path d="M4 5h16v4H4zM5.5 9v10h13V9M10 13h4" />,
  monitor: <path d="M3 4h18v13H3zM9 21h6M12 17v4" />,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  upload: <path d="M12 16V5M7 9l5-5 5 5M5 20h14" />,
  table: <path d="M3 5h18v14H3zM3 10h18M10 10v9" />,
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l8-8M16 7l3 3" />
    </>
  ),
  link: <path d="M10 14l4-4M8 11l-2 2a3.5 3.5 0 0 0 5 5l2-2M16 13l2-2a3.5 3.5 0 0 0-5-5l-2 2" />,
  panel: <path d="M4 5h16v14H4zM9 5v14" />,
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
    </>
  ),
  circle: <circle cx="12" cy="12" r="7" />,
  circleDashed: <circle cx="12" cy="12" r="7" strokeDasharray="3 3" />,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, ...rest }: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
