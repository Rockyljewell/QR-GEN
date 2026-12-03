import { GITHUB, LICENSE } from "./site";

export interface NavLink {
  label: string;
  href: string;
  external?: boolean;
}
export interface NavColumn {
  title: string;
  links: NavLink[];
}

/** The whole header menu. Everything else is reachable from the footer and the docs. */
export const NAV: NavLink[] = [
  { label: "Demo", href: "/demo/" },
  { label: "Docs", href: "/docs/" },
  { label: "GitHub", href: GITHUB.url, external: true },
];

export const FOOTER: NavColumn[] = [
  {
    title: "Scan",
    links: [
      { label: "Live demo", href: "/demo/" },
      { label: "Scan an image", href: "/demo/#image" },
      { label: "Generate a code", href: "/demo/#generate" },
      { label: "Receive a delivery", href: "/receiving/" },
      { label: "Find a product", href: "/picking/" },
      { label: "Print planner", href: "/plan/" },
      { label: "Offline tools", href: "/offline/" },
    ],
  },
  {
    title: "Build",
    links: [
      { label: "Quick start", href: "/docs/quick-start/" },
      { label: "Documentation", href: "/docs/" },
      { label: "API reference", href: "/docs/api/" },
      { label: "Symbologies", href: "/docs/symbologies/" },
      { label: "Platform packages", href: "/sdk/" },
      { label: "Agent Skills", href: "/agent-skills/" },
      { label: "llms.txt", href: "/llms.txt" },
    ],
  },
  {
    title: "SDK",
    links: [
      { label: "Barcode scanning", href: "/products/barcode-scanning/" },
      { label: "Batch scanning", href: "/products/batch-scanning/" },
      { label: "ID scanning", href: "/products/id-scanning/" },
      { label: "Barcode generator", href: "/products/barcode-generator/" },
      { label: "Use cases", href: "/solutions/" },
      { label: "Cost", href: "/pricing/" },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: GITHUB.url, external: true },
      { label: "Issues", href: GITHUB.issues, external: true },
      { label: "Discussions", href: GITHUB.discussions, external: true },
      { label: "Releases", href: `${GITHUB.url}/releases`, external: true },
      { label: "License", href: LICENSE.url, external: true },
      { label: "Credit QRGen", href: "/docs/credit/" },
      { label: "About", href: "/about/" },
    ],
  },
];
