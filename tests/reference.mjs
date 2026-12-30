import { chromium } from "@playwright/test";
import fs from "node:fs";
const b = await chromium.launch({ channel: "chrome", headless: true });
const base = "https://latdawwar-engineer-view.floralfairy16.chatgpt.site/";
const screens = [
    "roles",
    "workshop",
    "customer",
    "shop",
    "individual",
    "warehouse",
    "shop2",
    "admin",
    "pricing",
    "finance",
    "settings",
];
fs.mkdirSync("docs/reference", { recursive: true });
try {
    for (let n = 0; n < screens.length; n += 3) {
        await Promise.all(
            screens.slice(n, n + 3).map(async (role) => {
                const p = await b.newPage();
                try {
                    const query =
                        {
                            roles: "roles=1",
                            pricing: "staff=1",
                            finance: "demo=admin&finance=1",
                            settings: "demo=admin&settings=pricing",
                        }[role] || "demo=" + role;
                    await p.goto(base + "?" + query, {
                        waitUntil: "domcontentloaded",
                        timeout: 22000,
                    });
                    await p.waitForTimeout(2900);
                    await p
                        .getByText(
                            role === "roles"
                                ? "اختر دورك"
                                : role === "settings"
                                  ? "الرسوم والمحاكي"
                                  : role === "finance"
                                    ? "الإدارة المالية"
                                    : "صوت التنبيهات",
                            { exact: true },
                        )
                        .first()
                        .waitFor({ timeout: 13000 });
                    for (const [width, height] of [
                        [390, 844],
                        [1366, 768],
                    ]) {
                        await p.setViewportSize({ width, height });
                        await p.evaluate(() => document.fonts.ready);
                        await p.waitForTimeout(650);
                        await p.screenshot({
                            path:
                                "docs/reference/" + role + "-" + width + ".jpg",
                            type: "jpeg",
                            quality: 80,
                        });
                    }
                    console.log(role);
                } catch (e) {
                    console.log(role, e.message.slice(0, 90));
                } finally {
                    await p.close();
                }
            }),
        );
    }
} finally {
    await b.close();
}
