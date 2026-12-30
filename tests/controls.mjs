import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const base = process.env.LATDAWWAR_E2E_URL;
assert.equal(base, "http://127.0.0.1:8098/");
const b = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
async function login(k) {
    const p = await b.newPage();
    p.setDefaultTimeout(7000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
        if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    await p.goto(base + "?demo=" + k);
    await p.waitForSelector(".portal");
    return p;
}
try {
    const a = await login("admin"),
        w = await login("workshop"),
        c = await login("customer");
    async function save(field, action = "settings") {
        const form = a
            .locator("form")
            .filter({ has: a.locator('[name="' + field + '"]') })
            .first();
        const wait = a.waitForResponse((r) =>
            r.url().endsWith("/actions/" + action),
        );
        await form.locator("button:not([type=button])").last().click();
        const r = await wait;
        assert.equal(
            r.status(),
            200,
            JSON.stringify(await r.json()).slice(0, 200),
        );
        await a.waitForTimeout(400);
    }
    await a.goto(base + "#settings");
    await a.locator('[data-result="supplier"]').waitFor();
    assert.ok(
        (await a.locator('[data-result="supplier"]').textContent()).includes(
            "940.00",
        ),
    );
    await a.fill('[name="inquiry"]', "13");
    await a.fill('[name="reason"]', "اختبار تكامل الإدارة");
    await save("inquiry");
    await c.goto(base + "#new");
    await c.reload();
    await c.getByText("سعّر لي", { exact: true }).click();
    await c.getByText(/13.00.*للتسعير/).waitFor();
    console.log("simulator and inquiry");
    await a.fill('[name="inquiry"]', "10");
    await a.fill('[name="reason"]', "إعادة القيم");
    await save("inquiry");
    await a.goto(base + "#settings/identity");
    await a.fill('input[name="name"]', "الاختبار المحلي");
    await a.fill('input[name="color"]', "#ab4312");
    await save("name");
    await w.reload();
    await w
        .locator(".logo")
        .filter({ hasText: "الاختبار المحلي" })
        .waitFor()
        .catch(async () => {
            assert.ok(
                (await w.locator(".logo").textContent()).includes(
                    "الاختبار المحلي",
                ),
            );
        });
    assert.equal(
        await w
            .locator(".portal")
            .evaluate((e) => getComputedStyle(e).getPropertyValue("--green")),
        "#ab4312",
    );
    await a.fill('input[name="name"]', "لاتدوّر");
    await a.fill('input[name="color"]', "#f45c18");
    await save("name");
    for (const key of ["payments", "wallet", "sharing", "sound", "delivery"])
        await a.selectOption('[name="' + key + '"]', "0");
    await save("payments");
    await w.reload();
    await w.waitForSelector(".portal");
    assert.equal(
        await w.locator(".wallet-strip,.sound,[data-nav=qr]").count(),
        0,
    );
    const state = await (await c.request.get(base + "api/v1/state")).json();
    await c.goto(
        base + "#orders/" + state.orders.find((o) => o.status === "offers").id,
    );
    await c.reload();
    await c.getByText("الدفع معطل").waitFor();
    assert.equal(await c.getByText("مراجعة الفاتورة").count(), 0);
    for (const key of ["payments", "wallet", "sharing", "sound", "delivery"])
        await a.selectOption('[name="' + key + '"]', "1");
    await save("payments");
    console.log("identity, color and toggles");
    await a.goto(base + "#settings/banners");
    await a.fill("[name=title]", "بانر الربط التجريبي");
    await save("title", "banner");
    await w.reload();
    await w.getByText("بانر الربط التجريبي").waitFor();
    await a.fill("[name=title]", "قطعة غيارك وأنت في مكانك");
    await save("title", "banner");
    await w.locator(".locations>summary").click();
    await w.locator(".locations details summary").last().click();
    const f = w.locator(".locations form").last();
    for (const [key, val] of Object.entries({
        name: "فرع الاختبار",
        city: "الرياض",
        address: "العليا",
    }))
        await f.locator("[name=" + key + "]").fill(val);
    await f.locator("button").click();
    await w
        .getByText(/فرع الاختبار/)
        .first()
        .waitFor();
    await a.goto(base + "#settings/branches");
    await a.reload();
    await a.locator(".locations>summary").click();
    const ws = (await (await w.request.get(base + "api/v1/state")).json()).user;
    await a.locator(".locations select").first().selectOption(String(ws.id));
    await a
        .getByText(/فرع الاختبار/)
        .first()
        .waitFor();
    console.log("banner and branches");
    assert.deepEqual(errors, []);
} finally {
    await b.close();
}
