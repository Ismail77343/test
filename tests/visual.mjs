import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", headless: true });
const base = process.env.LATDAWWAR_E2E_URL || "http://127.0.0.1:8096/";
const widths = [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1366, 768],
    [1920, 1080],
];
const errors = [],
    report = [];
fs.mkdirSync("docs/screens", { recursive: true });
try {
    for (const role of process.argv.slice(2).length
        ? process.argv.slice(2)
        : [
              "roles",
              "workshop",
              "customer",
              "shop",
              "warehouse",
              "individual",
              "shop2",
              "wholesale",
              "salvage",
              "operations",
              "field",
              "finance",
              "pricing",
              "admin",
          ]) {
        const p = await b.newPage();
        p.setDefaultTimeout(9000);
        p.on("pageerror", (e) => errors.push([role, e.message]));
        p.on("response", (r) => {
            if (r.status() >= 400) errors.push([role, r.status(), r.url()]);
        });
        await p.goto(base);
        await p.waitForSelector(".portal-entry");
        if (role !== "roles") {
            const button = p.locator("[data-role=" + role + "]");
            if (!(await button.isVisible()))
                await p
                    .locator(".portal-entry details")
                    .first()
                    .locator("summary")
                    .click();
            await button.click();
            await p.waitForSelector(".portal");
        }
        for (const tab of role === "admin"
            ? [
                  "dashboard",
                  "money",
                  "desk",
                  "settings",
                  "settings/identity",
                  "settings/banners",
                  "people",
                  "reports",
                  "roles",
                  "catalog",
                  "audit",
                  "settings/branches",
                  "settings/qr",
              ]
            : role === "workshop"
              ? [
                    "dashboard",
                    "new",
                    "qr",
                    "referrals",
                    "orders",
                    "money",
                    "account",
                    "offers",
                    "returns",
                ]
              : role === "customer"
                ? [
                      "dashboard",
                      "orders",
                      "offers",
                      "sales",
                      "returns",
                      "new",
                      "account",
                  ]
                : role === "shop"
                  ? ["dashboard", "orders", "sales", "offers", "money"]
                  : role === "finance"
                    ? ["dashboard", "money"]
                    : role === "pricing"
                      ? ["dashboard", "orders", "offers"]
                      : ["dashboard"]) {
            if (tab !== "dashboard") await p.goto(base + "#" + tab);
            await p.waitForTimeout(100);
            for (const [width, height] of widths) {
                await p.setViewportSize({ width, height });
                await p.evaluate(async () => {
                    await document.fonts.ready;
                    await new Promise((r) =>
                        requestAnimationFrame(() => requestAnimationFrame(r)),
                    );
                });
                const result = await p.evaluate(() => ({
                    overflow: Math.max(
                        document.documentElement.scrollWidth - innerWidth,
                        ...[...document.querySelectorAll("dialog")].map(
                            (el) => el.scrollWidth - el.clientWidth,
                        ),
                    ),
                    visible: !!document.querySelector(".portal-entry,main"),
                    badImages: [...document.images].filter(
                        (x) => x.complete && !x.naturalWidth,
                    ).length,
                }));
                const key = [role, tab.replace("/", "-"), width].join("-");
                if (result.overflow > 1 || !result.visible || result.badImages)
                    errors.push([key, result]);
                report.push([key, result]);
                if (
                    [390, 1366].includes(width) ||
                    (role === "workshop" && tab === "dashboard")
                )
                    await p.screenshot({
                        path: "docs/screens/" + key + ".jpg",
                        type: "jpeg",
                        quality: 78,
                        fullPage: false,
                    });
            }
        }
        await p.close();
        console.log(role, report.length, errors.length);
    }
    fs.writeFileSync(
        "docs/screens/checks.json",
        JSON.stringify({ report, errors }, null, 2),
    );
    console.log(errors.slice(0, 15));
    assert.equal(errors.length, 0);
} finally {
    await b.close();
}
