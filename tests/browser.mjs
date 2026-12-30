import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const errors = [];
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
    const base = process.env.LATDAWWAR_E2E_URL || "http://127.0.0.1:8096/";
    const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
    });
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
        if (r.status() >= 400) console.log(r.status(), r.url());
    });
    await page.goto(base);
    await page.waitForSelector(".portal-entry");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: ".preview/home.png" });
    for (const role of ["workshop", "customer", "shop", "finance", "admin"]) {
        await page.setViewportSize(
            role === "admin"
                ? { width: 1280, height: 900 }
                : { width: 390, height: 844 },
        );
        if (role === "finance")
            await page.locator(".portal-entry summary").first().click();
        await page.locator('[data-role="' + role + '"]').click();
        await page.waitForSelector(".parts");
        await page.screenshot({ path: ".preview/" + role + ".png" });
        const state = await (
            await page.request.get(base + "api/v1/state")
        ).json();
        assert.equal(state.user.kind, role);
        console.log(role, state.orders.length);
        for (const tab of role === "admin"
            ? [
                  "orders",
                  "settings",
                  "people",
                  "money",
                  "catalog",
                  "roles",
                  "reports",
                  "audit",
              ]
            : ["orders", "account", "money"]) {
            await page.goto(base + "#" + tab);
            await page.waitForTimeout(180);
            assert.ok(await page.locator("main").count(), tab);
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - innerWidth,
            );
            assert.ok(
                overflow <= 1,
                role + " " + tab + " overflow " + overflow,
            );
        }
        if (role === "customer") {
            await page.goto(
                base +
                    "#orders/" +
                    state.orders.find((o) => o.status === "offers").id,
            );
            await page.waitForSelector("input[type=radio]");
            await page.locator("input[type=radio]").nth(0).check();
            await page.locator("input[type=radio]").nth(3).check();
            await page.getByText("مراجعة الفاتورة").click();
            await page.getByText("المطلوب الآن").waitFor();
        }
        if (role === "admin") {
            const r = await page.goto(base + "admin");
            console.log(
                r.status(),
                page.url(),
                (await page.locator("body").innerText()).slice(0, 140),
            );
            await page.getByText("فتح مركز العمليات").waitFor();
            await page.screenshot({ path: ".preview/filament.png" });
            await page.goto(base);
        }

        await page.getByText("جميع الأدوار").click();
        await page.waitForSelector(".role-grid");
    }
} finally {
    await browser.close();
    assert.deepEqual(errors, []);
}
