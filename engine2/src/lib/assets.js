import {staticFile} from 'remotion';

// A job may point at a file inside public/ (relative) or at an absolute http(s) URL.
// Relative paths are served by Remotion from the public dir; absolute URLs are used as-is.
export const asset = (p) => {
  if (!p) return '';
  if (/^(https?:|data:|blob:)/i.test(p)) return p;
  return staticFile(p.replace(/^\/+/, ''));
};

export const theme = (props) => ({
  accent: props.accent || '#FFC400',
  ink: props.ink || '#0B0B0B',
  brand: props.brand || 'BRAND',
  tagline: props.tagline || '',
  phone: props.phone || '',
  services: props.services || '',
  location: props.location || '',
});
