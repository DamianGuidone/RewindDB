import type { ReactNode, SVGProps } from 'react';

export type IconName =
  | 'files'
  | 'sources'
  | 'plan'
  | 'connection'
  | 'editor'
  | 'execution'
  | 'trial'
  | 'history'
  | 'manual'
  | 'pin'
  | 'unpin'
  | 'commands'
  | 'save'
  | 'search'
  | 'check'
  | 'close'
  | 'undo'
  | 'snippets'
  | 'copy'
  | 'refresh'
  | 'shield'
  | 'float'
  | 'dock';

const paths: Record<IconName, ReactNode> = {
  files: (
    <>
      <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2h7.5A1.5 1.5 0 0 1 19.5 9.5v7A1.5 1.5 0 0 1 18 18H4.5A1.5 1.5 0 0 1 3 16.5z" />
      <path d="M3 10h16" />
    </>
  ),
  sources: (
    <>
      <circle cx="6" cy="5.5" r="2" />
      <circle cx="18" cy="8.5" r="2" />
      <circle cx="6" cy="18.5" r="2" />
      <path d="M6 7.5v9M8 5.5h4a4 4 0 0 1 4 4v-1" />
    </>
  ),
  plan: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" />
      <circle cx="4.5" cy="12" r="1" />
      <circle cx="4.5" cy="18" r="1" />
    </>
  ),
  connection: (
    <>
      <ellipse cx="12" cy="5.5" rx="7" ry="2.5" />
      <path d="M5 5.5v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
      <path d="M5 11.5v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
    </>
  ),
  editor: (
    <>
      <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
      <path d="M13.5 5 10.5 19" />
    </>
  ),
  execution: <path d="M8 5.5v13l11-6.5z" />,
  trial: (
    <>
      <path d="M9 3h6M10 3v6L5 18a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3" />
      <path d="M7.5 15h9" />
    </>
  ),
  history: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  manual: (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5.5A1.5 1.5 0 0 1 4 16.5z" />
      <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H15a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h3.5a1.5 1.5 0 0 0 1.5-1.5z" />
    </>
  ),
  commands: (
    <>
      <path d="m5 7 4 4-4 4M11 15h8" />
    </>
  ),
  save: (
    <>
      <path d="M5 3h11l3 3v15H5z" />
      <path d="M8 3v5h8V3M8 21v-7h8v7" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  pin: (
    <>
      <path d="M9 4h6l-1 6 3 3v2H7v-2l3-3z" />
      <path d="M12 15v6" />
    </>
  ),
  unpin: (
    <>
      <path d="m5 5 14 14" />
      <path d="M9 4h6l-1 6 3 3v2H7v-2l3-3z" />
      <path d="M12 15v6" />
    </>
  ),
  check: <path d="m4.5 12.5 5 5L19.5 7" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  undo: (
    <>
      <path d="M8.5 6 4 10.5 8.5 15" />
      <path d="M4.5 10.5H14a5 5 0 0 1 0 10h-3" />
    </>
  ),
  snippets: (
    <>
      <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <path d="M20 3v5h-5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 5 5.5v5c0 4.5 3 7.8 7 9.5 4-1.7 7-5 7-9.5v-5z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  float: (
    <>
      <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z" />
      <path d="M4 9.5h16" />
    </>
  ),
  dock: (
    <>
      <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z" />
      <path d="M9 9.5v5" />
    </>
  ),
};

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
}

/** Íconos SVG livianos, sin dependencias y con stroke consistente. */
export function Icon({ name, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
