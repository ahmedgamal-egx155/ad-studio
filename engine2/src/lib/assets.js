import {staticFile} from 'remotion';
import {resolveStyle, DEFAULT_STYLE} from './motion';
import {resolveColour, DEFAULT_COLOUR} from './colors';

// A job may point at a file inside public/ (relative) or at an absolute http(s) URL.
// Relative paths are served by Remotion from the public dir; absolute URLs are used as-is.
export const asset = (p) => {
  if (!p) return '';
  if (/^(https?:|data:|blob:)/i.test(p)) return p;
  return staticFile(p.replace(/^\/+/, ''));
};

// The look of the video: motion style + colour preset, then the brand block.
//
// No demo content. If the job has no brand, no tagline, no phone, no services and no
// location, those fields are empty strings and the compositions draw nothing there. There
// is no fallback to a sample brand, a sample tagline or a sample phone number.
//
// `style` picks the motion treatment (see lib/motion.js), `color` picks the palette
// (see lib/colors.js). Passing accent or ink directly overrides the palette.
export const theme = (props) => {
  const p = props || {};
  const style = resolveStyle(p.style || p.styleId || DEFAULT_STYLE);
  // A named preset wins when the job names one. Raw accent/ink are for a custom brand
  // colour and apply when no preset is named. With neither, the default preset is used.
  const named = resolveColour(p.color || p.colour || p.colorId);
  const custom = !named && (p.accent || p.ink);
  const colour = named || (custom ? null : resolveColour(DEFAULT_COLOUR));

  return {
    // axes
    style: style.id,
    styleLabel: style.label,
    colour: colour ? colour.id : 'custom',
    colourLabel: colour ? colour.label : '',

    // palette
    accent: colour ? colour.accent : (p.accent || '#FFC400'),
    ink: colour ? colour.ink : (p.ink || '#0B0B0B'),

    // brand block: never a default, only what the job actually gave
    brand: p.brand || '',
    tagline: p.tagline || '',
    phone: p.phone || '',
    cta: p.cta || '',
    services: p.services || '',
    location: p.location || '',

    // Structural words that are part of the layout, not the user's content. They have
    // defaults because the layout needs a word there, and every one can be overridden.
    beforeLabel: p.beforeLabel || 'قبل',
    afterLabel: p.afterLabel || 'بعد',
    withoutLabel: p.withoutLabel || 'من غير',
    withLabel: p.withLabel || 'مع',
    customerName: p.customerName || 'عميل',
    customerInitial: p.customerInitial || 'ع',
    offerLabel: p.offerLabel || '',
    priceLabel: p.priceLabel || 'السعر',
    stepWord: p.stepWord || 'خطوة',
    ofWord: p.ofWord || 'من',
    replyText: p.replyText || '',
  };
};
