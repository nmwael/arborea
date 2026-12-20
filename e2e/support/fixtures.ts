import { expect } from "@playwright/test";
import { test as base } from "playwright-bdd";

export const test = base.extend<{ browserErrors: string[] }>({
  browserErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console: ${message.text()}`);
      });
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      await use(errors);
      expect(errors, "unexpected browser console or page errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
