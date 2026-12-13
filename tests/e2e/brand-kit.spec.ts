import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { brandArchive, brandBackgrounds, brandColors, brandLogos, copySvg } from "../../src/lib/brand-files";
import palette from "../../src/lib/brand-palette.generated.json";
import { destinations } from "../../src/lib/site-navigation";
import { THEME_COOKIE } from "../../src/lib/theme-cookie";

const logos = brandLogos.flatMap(({ svg, pngs }) => [svg, ...pngs]);
const downloads = [...logos, brandArchive];
const filename = (href: string) => href.split("/").at(-1)!;
const rgb = (hex: string) => `rgb(${hex.slice(1).match(/../g)!.map((pair) => parseInt(pair, 16)).join(", ")})`;

for (const width of [390, 1280]) {
  test.describe(`brand kit at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, isMobile: width === 390, hasTouch: width === 390 });

    for (const theme of brandBackgrounds) {
      test(`shows the correct artwork and palette in ${theme} mode`, async ({ page, context, baseURL }) => {
        await context.addCookies([{ name: THEME_COOKIE, value: theme, url: baseURL! }]);
        await page.goto(destinations.brand.href);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const main = page.getByRole("main");
        await expect(main.getByRole("heading", { level: 1 })).toHaveText("Brand kit");
        for (const { href, label } of downloads) {
          const link = main.getByRole("link", { name: label, exact: true });
          await expect(link).toBeVisible();
          await expect(link).toHaveAttribute("href", href);
          await expect(link).toHaveAttribute("download", "");
        }
        for (const { background, svg, kind } of brandLogos) {
          const image = main.getByRole("img", { name: `Staygreen ${kind} for ${background} backgrounds` });
          await expect(image).toHaveAttribute("src", svg.href);
          await expect(image).toBeVisible();
          expect(await image.evaluate(async (img: HTMLImageElement) => {
            await img.decode();
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 32;
            const pixels = canvas.getContext("2d")!;
            pixels.drawImage(img, 0, 0, 32, 32);
            return pixels.getImageData(0, 0, 32, 32).data.some((value, index) => index % 4 === 3 && value > 0);
          })).toBe(true);
          await expect(image.locator("..")).toHaveCSS("background-color", rgb(palette[background]["--ground"]));
        }
        for (const background of brandBackgrounds) {
          const group = main.getByRole("region", { name: background === "light" ? "Light palette" : "Dark palette" });
          for (const { name, token } of brandColors) {
            const swatch = group.getByText(name, { exact: true });
            await expect(swatch.locator("span")).toHaveCSS("background-color", rgb(palette[background][token]));
            await expect(swatch.locator("..").locator("dd")).toHaveText(palette[background][token]);
          }
        }
        const layout = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
        expect(layout).toEqual([width, width]);

        const home = page.getByRole("banner").getByRole("link", { name: destinations.home.label, exact: true });
        await home.click({ button: "right" });
        const panel = page.getByRole("group", { name: "Logo downloads" });
        await expect(panel.getByRole("button", { name: "Copy SVG" })).toBeFocused();
        const menu = await panel.boundingBox();
        expect(menu!.x).toBeGreaterThanOrEqual(0);
        expect(menu!.x + menu!.width).toBeLessThanOrEqual(width);
        await page.keyboard.press("Escape");
        await expect(panel).toBeHidden();
        await expect(home).toBeFocused();
      });
    }
  });
}

test.describe("logo context menu and file downloads", () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });

  test("copies the light wordmark SVG, serves every listed file and downloads the archive", async ({ page, context, request, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await page.goto(destinations.brand.href);
    const home = page.getByRole("banner").getByRole("link", { name: destinations.home.label, exact: true });
    const panel = page.getByRole("group", { name: "Logo downloads" });
    await home.click({ button: "right" });
    const copy = panel.getByRole("button", { name: "Copy SVG" });
    await expect(copy).toBeFocused();
    await copy.click();
    await expect(panel.getByRole("status")).toHaveText("SVG copied to clipboard.");
    const svg = await request.get(copySvg.href);
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    // The Windows clipboard converts the SVG's LF to CRLF.
    expect(clipboard.replaceAll("\r\n", "\n")).toBe(await svg.text());

    await panel.getByText("PNG downloads", { exact: true }).click();
    // Every link is checked for its address, its download attribute and the file the origin serves.
    // Only the archive goes through the browser's download: Chromium drops one of many downloads
    // started back to back from a tab now and then (gate 8, 2026-12-13: the twelfth click got no
    // request at all), and the download itself is the browser's, not ours.
    for (const { href, type, label } of downloads) {
      const link = panel.getByRole("link", { name: label, exact: true });
      await expect(link).toHaveAttribute("href", href);
      await expect(link).toHaveAttribute("download", "");
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
      expect(response.headers()["content-type"].split(";")[0], href).toBe(type);
      if (href === brandArchive.href) {
        expect(Object.keys(unzipSync(await response.body())).sort()).toEqual(logos.map(({ href }) => filename(href)).sort());
      } else {
        // Decode the actual same-origin SVG/PNG in Chromium, including the archive's PNG sizes.
        expect(await page.evaluate(async (source) => {
          const image = new Image();
          image.src = source;
          await image.decode();
          return image.naturalWidth;
        }, href)).toBeGreaterThan(0);
      }
    }
    const archive = panel.getByRole("link", { name: brandArchive.label, exact: true });
    const [download] = await Promise.all([page.waitForEvent("download"), archive.click()]);
    expect(download.suggestedFilename()).toBe(filename(brandArchive.href));
    expect(await download.failure()).toBeNull();

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    for (const key of ["ContextMenu", "Shift+F10"]) {
      await home.press(key);
      await expect(copy).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(home).toBeFocused();
    }
    await home.click();
    await expect(page).toHaveURL(new URL(destinations.home.href, baseURL).href);
  });
});
