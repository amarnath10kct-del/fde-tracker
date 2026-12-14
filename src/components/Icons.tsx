import type { ReactNode } from 'react';

type P = { className?: string };

const svg = (children: ReactNode, className = 'h-6 w-6') => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const IconToday = ({ className }: P) =>
  svg(
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>,
    className,
  );

export const IconCatchUp = ({ className }: P) =>
  svg(
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </>,
    className,
  );

export const IconPlan = ({ className }: P) =>
  svg(
    <>
      <path d="m12 2 10 5-10 5L2 7z" />
      <path d="m2 17 10 5 10-5" />
      <path d="m2 12 10 5 10-5" />
    </>,
    className,
  );

export const IconWeeks = ({ className }: P) =>
  svg(
    <>
      <path d="M4 22V4" />
      <path d="M4 4h13l-2.5 4L17 12H4" />
    </>,
    className,
  );

export const IconStats = ({ className }: P) => svg(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />, className);

export const IconCode = ({ className }: P) => svg(<path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 4l-4 16" />, className);

export const IconInfo =({ className }: P) =>
  svg(
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </>,
    className,
  );

export const IconCheck = ({ className = 'h-5 w-5' }: P) => svg(<path d="M20 6 9 17l-5-5" />, className);

export const IconChevron = ({ className = 'h-5 w-5' }: P) => svg(<path d="m9 18 6-6-6-6" />, className);

export const IconFlame = ({ className = 'h-4 w-4' }: P) =>
  svg(<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4.5 2-7.5 2 1 3 3.5 3 5.5 1.2-1.2 1.2-4 0-9z" />, className);

export const IconClose = ({ className = 'h-5 w-5' }: P) => svg(<path d="M18 6 6 18M6 6l12 12" />, className);
