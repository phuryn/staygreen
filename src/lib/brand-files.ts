export const brandBackgrounds = ["light", "dark"] as const;
export type BrandBackground = typeof brandBackgrounds[number];

export const brandColors = [
  { name: "Logo green", token: "--up" },
  { name: "Ink", token: "--ink" },
  { name: "Background", token: "--ground" },
  { name: "Cobalt", token: "--accent" },
] as const;

export const brandLogos = brandBackgrounds.flatMap((background) => ([
  { kind: "wordmark", name: "Wordmark", widths: [256, 512, 1024] },
  { kind: "mark", name: "Mark", widths: [64, 128, 256] },
] as const).map(({ kind, name, widths }) => {
  const stem = `/brand/staygreen-${kind}-${background}`;
  return {
    kind, name, background,
    svg: { href: `${stem}.svg`, label: `${name} SVG for ${background} backgrounds`, type: "image/svg+xml" },
    pngs: widths.map((width) => ({
      href: `${stem}-${width}.png`, label: `${name} PNG, ${width} px wide, for ${background} backgrounds`, type: "image/png", width,
    })),
  };
}));

export const brandArchive = { href: "/brand/staygreen-brand-kit.zip", label: "Download brand kit (.zip)", type: "application/zip" };
export const copySvg = brandLogos[0].svg;
