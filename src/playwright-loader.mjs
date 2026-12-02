import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

/**
 * Resolve Playwright from standard package resolution or an explicit env override
 * (CLEANREPRO_PLAYWRIGHT_PATH) for monorepos and custom CI images.
 */
export async function loadPlaywright() {
  const override = process.env.CLEANREPRO_PLAYWRIGHT_PATH;
  if (override) {
    if (override.endsWith('.mjs') || override.endsWith('.js')) {
      return await import(pathToFileURL(override).href);
    }
    const req = createRequire(override.endsWith('/') ? override : `${override}/`);
    return req('playwright');
  }
  try {
    return await import('playwright');
  } catch (err) {
    throw new Error(
      `Failed to load "playwright". Install it with "npm install playwright && npx playwright install chromium" or set CLEANREPRO_PLAYWRIGHT_PATH. Original error: ${err.message}`
    );
  }
}
