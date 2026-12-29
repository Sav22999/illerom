/**
 * The colours of a widget (widgets.json), for both generators: each as [light, dark]. accent, danger, warn and ok are for
 * shapes; with "Ink" they are for words, darker or lighter by as little as it takes to be read; with "Soft" they are behind a
 * label. "track" is the part of a ring or of a week still to fill. All that is written has at least 4.5:1 (AA of WCAG) on both
 * ends of the background, and nothing is written half transparent. "bar" is beside a row that has nothing to say.
 * labels: whether something is written on the soft ones too.
 */
const TONES = ['accent', 'danger', 'warn', 'ok'], LEAST = 4.5;
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, part) => `#${rgb(a).map((x, i) => Math.round(x * part + rgb(b)[i] * (1 - part)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const light = (c) => rgb(c).map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

export function paint(slug, common, own, labels) {
  const both = [0, 1], out = { ...own };
  const worst = (ink, i, ...on) => Math.min(...['top', 'bottom', ...on].map((k) => contrast(ink, out[k][i])));
  const night = both.map((i) => light(out.text[i]) > 0.5); // light words: on a coloured or dark background
  const readable = (c, i, least, ...on) => {
    for (let part = 1; part > 0; part -= 0.04) { const ink = mix(c, night[i] ? '#FFFFFF' : '#000000', part); if (worst(ink, i, ...on) >= least) return ink; }
    return out.text[i];
  };
  for (const t of TONES) {
    out[t] = own[t] ?? both.map((i) => common[t][night[i] ? 1 : 0]);
    out[`${t}Soft`] = own[`${t}Soft`] ?? both.map((i) => mix(out[t][i], out.top[i], 0.13));
    out[`${t}Ink`] = both.map((i) => readable(out[t][i], i, LEAST + 0.1, ...(labels ? [`${t}Soft`] : [])));
  }
  out.track = both.map((i) => mix(out.accent[i], out.bottom[i], 0.24));
  out.bar = both.map((i) => mix(out.accent[i], out.bottom[i], 0.5));
  out.muted = both.map((i) => readable(own.muted?.[i] ?? mix(out.text[i], out.bottom[i], 0.78), i, LEAST + 0.3));
  for (const i of both) for (const k of ['text', 'muted', ...TONES.map((t) => `${t}Ink`)]) {
    const r = worst(out[k][i], i, ...(labels && k.endsWith('Ink') ? [k.replace('Ink', 'Soft')] : []));
    if (r < LEAST) throw new Error(`widgets.json, ${slug}: "${k}" is hard to read (${i ? 'dark' : 'light'}, ${r.toFixed(2)}:1)`);
  }
  return out;
}
