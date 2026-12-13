import { readdirSync, readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Mark } from "@/components/Logo";
import { brandArchive, brandBackgrounds, brandColors, brandLogos, copySvg } from "@/lib/brand-files";
import palette from "@/lib/brand-palette.generated.json";

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root));
const filename = (href: string) => href.split("/").at(-1)!;
const files = brandLogos.flatMap(({ svg, pngs }) => [svg, ...pngs]);

function circles(svg: string) {
  return [...svg.matchAll(/<circle\b([^>]+)>/g)].map(([, attributes]) =>
    Object.fromEntries([...attributes.matchAll(/([\w-]+)="([^"]+)"/g)].map(([, name, value]) => [name, value])));
}

it("keeps the displayed palette equal to the kit's light and dark tokens", () => {
  const css = read("design/tokens.css").toString();
  const selectors = { light: ".theme-visitor {", dark: ".theme-dark {" };
  for (const background of brandBackgrounds) {
    const declarations = css.split(selectors[background])[1].split("}")[0];
    for (const { token } of brandColors) {
      expect(palette[background][token]).toBe(declarations.match(new RegExp(`${token}:\\s*(#[0-9a-f]{6});`, "i"))?.[1]);
    }
  }
});

it("renders the live mark geometry in both logo variants and the original site icon", () => {
  const live = renderToStaticMarkup(createElement(Mark));
  expect(circles(live)).toHaveLength(2);
  const icon = read("public/icon.svg").toString();
  const iconColor = read("design/tokens.css").toString().match(/--icon-green:\s*(#[0-9a-f]{6});/i)?.[1];
  expect(iconColor).toBeTruthy();
  expect(circles(icon)).toEqual(circles(live.replaceAll("var(--up)", iconColor!)));
  expect(icon.match(/viewBox="([^"]+)"/)?.[1]).toBe(live.match(/viewBox="([^"]+)"/)?.[1]);

  for (const { svg, kind, background } of brandLogos) {
    const artwork = read(`public${svg.href}`).toString();
    expect(circles(artwork)).toEqual(circles(live.replaceAll("var(--up)", palette[background]["--up"])));
    expect(artwork).not.toMatch(/<(text|style|script|image)\b|\bhref=|var\(/);
    if (kind === "wordmark") {
      expect(artwork).toContain(`<g fill="${palette[background]["--ink"]}"><path `);
      expect(artwork.match(/<path\b/g)).toHaveLength("Staygreen".length);
    } else {
      expect(artwork.match(/viewBox="([^"]+)"/)?.[1]).toBe(live.match(/viewBox="([^"]+)"/)?.[1]);
    }
  }
  expect(copySvg).toBe(brandLogos.find(({ kind, background }) => kind === "wordmark" && background === "light")?.svg);
});

it("contains every listed SVG and transparent PNG byte-for-byte in the kit", () => {
  const names = files.map(({ href }) => filename(href)).sort();
  expect(new Set(names).size).toBe(16);
  expect(readdirSync(new URL("public/brand/", root)).sort()).toEqual([...names, filename(brandArchive.href)].sort());
  const entries = unzipSync(read(`public${brandArchive.href}`));
  expect(Object.keys(entries).sort()).toEqual(names);
  for (const { href } of files) expect(Buffer.from(entries[filename(href)])).toEqual(read(`public${href}`));

  for (const { pngs, svg } of brandLogos) {
    const [, viewWidth, viewHeight] = read(`public${svg.href}`).toString().match(/viewBox="0 0 (\d+) (\d+)"/)!;
    for (const { href, width } of pngs) {
      const png = read(`public${href}`);
      expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, Math.ceil(width * Number(viewHeight) / Number(viewWidth))]);
      expect(png[25]).toBe(6); // RGBA PNG, with a transparent background.
    }
  }
});
