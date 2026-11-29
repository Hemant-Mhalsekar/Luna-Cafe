import { expect, test } from '@playwright/test';

// Phones from the smallest common width up: nothing on a page may stick out past the screen
// (it would be cut off, or make the page wobble sideways / zoom out on a phone).
const PAGES = ['/', '/games', '/menu', '/events', '/about', '/contact', '/book'];

for (const width of [320, 390]) {
  test(`every page fits a ${width}px-wide phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      // Let data-driven content (menu, games, events) arrive, then scroll through so every section
      // has played its entrance (some slide in from the side before they settle).
      await page.waitForLoadState('networkidle');
      for (let y = 0; y < 15000; y += 400) {
        await page.mouse.wheel(0, 400);
        await page.waitForTimeout(30);
      }
      await page.waitForTimeout(2500);

      const result = await page.evaluate(() => {
        const screen = document.documentElement.clientWidth;
        const tooWide: string[] = [];
        // Walk the page, skipping the inside of anything that scrolls or clips on purpose
        // (sideways tab rows, ribbons, photo frames) and hidden decoration.
        const walk = (el: Element) => {
          for (const child of el.children) {
            if (child.getAttribute('aria-hidden') === 'true') continue; // decoration and the spam trap
            const box = child.getBoundingClientRect();
            if (box.width && (box.right > screen + 1 || box.left < -1)) {
              tooWide.push(`<${child.tagName.toLowerCase()} class="${String(child.className).slice(0, 60)}"> ${Math.round(box.left)}–${Math.round(box.right)}px`);
            }
            if (!/(hidden|clip|auto|scroll)/.test(getComputedStyle(child).overflowX)) walk(child);
          }
        };
        walk(document.getElementById('main')!);
        return { tooWide: tooWide.slice(0, 5), pageWidth: document.documentElement.scrollWidth, screen };
      });
      expect(result.tooWide, `${path}: elements wider than a ${width}px screen`).toEqual([]);
      expect(result.pageWidth, `${path} scrolls sideways`).toBeLessThanOrEqual(result.screen);
    }
  });
}
