// Design system: clean black-and-white base, serif headlines, rounded cards, and the Karnataka red/yellow used with purpose
// (story rings, alerts, LIVE). Buttons are rounded rectangles, never pills.
export interface Palette {
  bg: string; surface: string; surfaceAlt: string; text: string; textMuted: string; textFaint: string;
  border: string; rule: string; brand: string; brandSoft: string; accent: string; live: string; danger: string; onBrand: string;
  scrim: string; isDark: boolean;
}

export const light: Palette = {
  bg: '#FFFFFF', surface: '#F6F6F4', surfaceAlt: '#ECECE9', text: '#111111', textMuted: '#555555', textFaint: '#8C8C88',
  border: '#DADAD6', rule: '#111111', brand: '#D62839', brandSoft: '#FBE4E6', accent: '#F4B400', live: '#12A150', danger: '#C81D2B', onBrand: '#FFFFFF',
  scrim: 'rgba(0,0,0,0.55)', isDark: false,
};

export const dark: Palette = {
  bg: '#0C0C0C', surface: '#161616', surfaceAlt: '#232323', text: '#F4F4F2', textMuted: '#A9A9A5', textFaint: '#767672',
  border: '#2E2E2E', rule: '#F4F4F2', brand: '#FF4D5E', brandSoft: '#3A1A1E', accent: '#FFC53D', live: '#2BD47D', danger: '#FF6B76', onBrand: '#FFFFFF',
  scrim: 'rgba(0,0,0,0.6)', isDark: true,
};

/** The Karnataka flag colours, sampled from the flag image shipped in assets/images/karnataka-flag.jpg. */
export const flag = { yellow: '#D9D101', red: '#CF0003' } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
/** Small, purposeful radii: just enough to soften an edge. Circles are reserved for story rings and status dots. */
export const radius = { sm: 3, md: 5, lg: 8, pill: 5 } as const;

export const font = {
  serif: 'Georgia' as const, // system serif: editorial feel without bundling fonts
  sans: undefined as string | undefined,
};

/** Small uppercase label style used for kickers, section heads and buttons. */
export const label = { fontSize: 11, fontWeight: '800' as const, letterSpacing: 1.1, textTransform: 'uppercase' as const };


/** Stable dark colour for a publisher monogram. */
export function sourceColor(name: string): string {
  const palette = ['#D62839', '#0F4C5C', '#5B1A4D', '#1F5C2E', '#3C2A8C', '#B3261E', '#144B3A', '#0B1F3A'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
