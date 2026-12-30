import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:8098/";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "?demo=workshop");
    await p.waitForSelector(".wallet-strip");
    const state = await (await p.request.get(base + "api/v1/state")).json();
    assert.ok(state.branches.some((x) => x.name === "فرع الاختبار"));
    assert.equal(state.settings.color, "#f45c18");
    assert.equal(state.banners[0].role, "workshop");
    assert.equal(Number(state.settings.inquiry), 10);
    await p.locator(".sound button").click();
    await p.getByText("كتم الصوت").waitFor();
    await p.locator(".sound button").click();
    await p.getByText("تفعيل الصوت").waitFor();
    await p.locator(".language").click();
    await p.waitForSelector("html[dir=ltr] .wallet-strip");
    assert.equal(
        await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
    );
    await p.locator(".language").click();
    await p.waitForSelector("html[dir=rtl] .wallet-strip");
    await p.getByText("تبديل الدور", { exact: true }).click();
    await p
        .locator("dialog button")
        .filter({ hasText: "العميل" })
        .first()
        .click();
    await p.waitForSelector(".portal-customer");
    assert.deepEqual(errors, []);
    console.log(
        "PASS persisted settings and branches, sound toggle, both directions, role switch",
    );
} finally {
    await b.close();
}
