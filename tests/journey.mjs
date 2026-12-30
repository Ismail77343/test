import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const errors = [];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const url = process.env.LATDAWWAR_E2E_URL;
if (!url?.startsWith("http://127.0.0.1:")) {
    await browser.close();
    throw Error(
        "Use a dedicated local test database and set LATDAWWAR_E2E_URL.",
    );
}
const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(7000);
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", async (r) => {
    if (r.status() >= 400) errors.push(r.url());
    if (r.status() >= 400)
        console.log(r.status(), r.url(), (await r.text()).slice(0, 220));
});
const click = (s) => p.getByText(s, { exact: true }).first().click();
const fill = (k, v) =>
    p
        .locator('[name="' + k + '"]')
        .first()
        .fill(v);
async function login(n) {
    await p
        .locator(
            '[data-role="' +
                { 0: "customer", 2: "shop", 7: "pricing" }[n] +
                '"]',
        )
        .click();
    await p.waitForSelector(".portal");
}
async function out() {
    await p
        .getByText(/^(جميع الأدوار)$/)
        .first()
        .click();
    await p.waitForSelector(".role-grid");
}
try {
    await p.goto(url);
    await click("English");
    await p.waitForSelector('html[dir="ltr"] .role-grid');
    assert.equal(
        (await p.locator("[data-role=workshop]").textContent()).trim(),
        "Workshop",
    );
    await click("العربية");
    await p.waitForSelector('html[dir="rtl"] .role-grid');
    await login(0);
    await p.goto(url + "#new");
    for (const [k, v] of Object.entries({
        make: "تويوتا",
        model: "كامري",
        year: "2022",
        "items.0.name": "فلتر زيت",
        address: "الرياض",
        code: "LDW1012",
    }))
        await fill(k, v);
    await p.locator('input[name="terms"]').check();
    await click("إرسال الطلب");
    await p.waitForURL("**/#orders/*");
    const order = p.url();
    console.log("created", order);
    await out();
    await login(2);
    await p.goto(order);
    await click("تقديم عرض سعر");
    await fill("brand", "دينسو");
    await fill("cost", "180");
    await click("إرسال العرض");
    await p.waitForSelector(".box strong");
    console.log("quoted");
    await out();
    await login(7);
    await p.goto(order);
    await click("اعتماد العرض");
    await p.getByText(/معتمد حتى/).waitFor();
    console.log("approved");
    await out();
    await login(0);
    await p.goto(order);
    await p.locator("input[type=radio]").first().check();
    await click("مراجعة الفاتورة");
    await p.getByText(/ادفع تجريبيًا/).click();
    await p.waitForSelector(".badge.paid");
    console.log("paid");
    await out();
    await login(2);
    await p.goto(order);
    await click("القطعة جاهزة");
    await p.waitForSelector(".badge.ready");
    await out();
    await login(0);
    await p.goto(order);
    const code = await p.locator(".pin strong").textContent();
    await out();
    await login(2);
    await p.goto(order);
    await fill("pin", code);
    await click("تأكيد التسليم");
    await p.waitForSelector(".badge.delivered");
    console.log("delivered");
} catch (e) {
    console.log((await p.locator("body").innerText()).slice(-550));
    throw e;
} finally {
    await browser.close();
    assert.deepEqual(errors, []);
}
