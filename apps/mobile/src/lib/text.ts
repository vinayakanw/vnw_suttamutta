export const initials = (name: string): string => {
  const parts = name.replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase();
};

/** Text to share: headline, source, and the original link. Never alters or embellishes the headline. */
export const shareText = (s: { title: string; url: string; source: { name: string } }): string =>
  `${s.title}\n— ${s.source.name}\n${s.url}\n\nvia Suttamutta`;
