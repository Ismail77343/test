import React, { useState } from "react";
import { t } from "../locale";
import { useApp, money, Metrics, Empty, sum, Badge } from "../ui";
import { Headset } from "lucide-react";
import { OrderList } from "../Orders";
import { Export } from "../Admin";
export function Desk() {
    const { orders, go } = useApp();
    const [tab, set] = useState(0);
    const open = orders.filter((o) => ["search", "offers"].includes(o.status));
    const groups = [
        open,
        open.filter((o) => o.items.every((i) => !i.quotes.length)),
        open.filter((o) => o.items.some((i) => !i.quotes.length)),
        orders.filter((o) =>
            o.items.some((i) => i.quotes.some((q) => q.approved)),
        ),
    ];
    return (
        <div className="stack narrow desk">
            <article className="row">
                <Headset />
                <div>
                    <h2>{t("مكتب التسعير")}</h2>
                    <p>
                        {t(
                            "استقبل الطلبات ووجّهها للموردين وأضف عروض الأسعار وتابع نشرها.",
                        )}
                    </p>
                </div>
            </article>
            <button className="back" onClick={() => go("returns")}>
                {t("متابعة المرتجعات والاستبدال")} ·{" "}
                {
                    orders
                        .flatMap((o) => o.items.flatMap((i) => i.tickets))
                        .filter(
                            (t) =>
                                t.status === "open" &&
                                ["exchange", "return"].includes(t.type),
                        ).length
                }
            </button>
            <div className="switches">
                {[
                    "الطلبات المفتوحة",
                    "بانتظار أول عرض",
                    "طلبات بلا عروض",
                    "العروض المنشورة",
                ].map((title, i) => (
                    <button
                        key={i}
                        className={tab === i ? "" : "soft"}
                        onClick={() => set(i)}
                    >
                        {t(title)} · {groups[i].length}
                    </button>
                ))}
            </div>
            <OrderList orders={groups[tab]} />
        </div>
    );
}
export function Finance() {
    const { orders } = useApp();
    const rows = orders.flatMap((o) =>
        o.items
            .filter((i) => i.status === "delivered" && i.allocation)
            .map((i) => {
                const a = i.allocation,
                    parts =
                        (i.quotes.find((q) => q.id === i.chosen)?.price || 0) *
                        i.qty;
                return {
                    order: o.id,
                    item: i.name,
                    parts,
                    supplier: a.supplier,
                    reward: a.reward,
                    net:
                        a.total -
                        (a.tax || 0) -
                        (a.shipping || 0) -
                        a.supplier -
                        a.reward,
                };
            }),
    );
    return (
        <section className="stack">
            <div className="between wrap">
                <div>
                    <h2>{t("الإدارة المالية")}</h2>
                    <p>
                        {t("العمليات المكتملة بالريال السعودي · توقيت الرياض")}
                    </p>
                </div>
                <Export
                    rows={rows.map((r) => ({
                        ...r,
                        parts: r.parts / 100,
                        supplier: r.supplier / 100,
                        reward: r.reward / 100,
                        net: r.net / 100,
                    }))}
                />
            </div>
            <Metrics
                rows={[
                    ["صافي إيرادات المنصة", "net"],
                    ["مبيعات القطع", "parts"],
                    ["مستحقات الموردين", "supplier"],
                    ["مستحقات الورش", "reward"],
                ].map(([k, v]) => [t(k), money(sum(rows, v))])}
            />
        </section>
    );
}
export function Cases() {
    const { orders, go } = useApp();
    const cases = orders.flatMap((o) =>
        o.items.flatMap((i) =>
            i.tickets
                .filter((x) => ["return", "exchange"].includes(x.type))
                .map((x) => ({ ...x, order: o.id, name: i.name })),
        ),
    );
    return (
        <div className="stack">
            {cases.length > 0 && <h3>{t("متابعة المرتجعات والاستبدال")}</h3>}
            {cases.map((x) => (
                <button
                    className="link between"
                    key={x.id}
                    onClick={() => go("orders/" + x.order)}
                >
                    <div>
                        #{x.order} · {x.name}
                        <small>{x.body}</small>
                    </div>
                    <Badge status={x.status} />
                </button>
            ))}
            <h3>{t("الطلبات المرتبطة")}</h3>
        </div>
    );
}
