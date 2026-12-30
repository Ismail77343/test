import React, { useState, useEffect } from "react";
import {
    useApp,
    Form,
    Fields,
    Select,
    Upload,
    Metrics,
    money,
    sum,
    kinds,
    api,
    Badge,
} from "../ui";
import { t } from "../locale";
import { MapPin, ChevronLeft, Wallet, Settings2 } from "lucide-react";
export function Branches() {
    const { branches, people = [], user, can, run } = useApp();
    const [id, set] = useState(user.id);
    const rows = branches.filter((b) => b.user_id == id);
    function edit(b) {
        return (
            <Form
                key={b.id || "new"}
                submit={(d) => run("branch", { ...d, id: b.id, user: id })}
                button={b.id ? t("حفظ") : t("إضافة فرع")}
            >
                <Fields
                    map={{
                        name: t("اسم الفرع"),
                        city: t("المدينة"),
                        address: t("العنوان"),
                    }}
                    values={b}
                    required
                />
                <div className="fields">
                    <Select
                        label={t("الحالة")}
                        name="active"
                        value={Number(b.active ?? 1)}
                        options={{ 1: t("نشط"), 0: t("موقوف") }}
                    />
                    <Select
                        name="primary"
                        label={t("الفرع الرئيسي")}
                        value={Number(b.primary ?? !rows.length)}
                        options={{ 1: t("نعم"), 0: t("لا") }}
                    />
                </div>
            </Form>
        );
    }
    return (
        <details className="locations">
            <summary>
                <MapPin size={18} />
                {t("المواقع والفروع")}
                <ChevronLeft size={17} />
            </summary>
            <div className="stack box" key={id}>
                {can("manage") && (
                    <Select
                        label={t("الحساب")}
                        value={id}
                        options={Object.fromEntries(
                            people
                                .filter((p) =>
                                    [
                                        "admin",
                                        "workshop",
                                        "shop",
                                        "warehouse",
                                        "individual",
                                        "salvage",
                                        "wholesale",
                                    ].includes(p.kind),
                                )
                                .map((p) => [p.id, p.name]),
                        )}
                        change={set}
                    />
                )}
                {rows.map((b) => (
                    <details key={b.id}>
                        <summary>
                            {b.name} · {b.city}{" "}
                            {b.primary ? t("الفرع الرئيسي") : ""}
                        </summary>
                        {edit(b)}
                    </details>
                ))}
                <details>
                    <summary>+ {t("إضافة فرع")}</summary>
                    {edit({})}
                </details>
            </div>
        </details>
    );
}
export function Simulator() {
    const { settings: s, run, notify } = useApp();
    const [v, set] = useState({
        parts: 1000,
        commission: s.commission,
        reward: s.reward,
        inquiry: s.inquiry,
    });
    const [model, show] = useState<any>(null);
    useEffect(() => {
        let live = true;
        const timer = setTimeout(async () => {
            try {
                const r = await api("actions/simulate", v);
                if (live) show(r);
            } catch (e) {
                if (live) {
                    show(null);
                    notify(e.message);
                }
            }
        }, 220);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [v]);
    return (
        <article className="stack">
            <h3>
                <Settings2 />
                {t("الرسوم والمحاكي")}
            </h3>
            <p>
                {t(
                    "العمولة على قيمة القطع فقط، والتوصيل مستقل. تُخصم رسوم التسعير عند الشراء.",
                )}
            </p>
            <Form
                button={t("حفظ للطلبات الجديدة")}
                submit={(d) =>
                    run("settings", {
                        reason: d.reason,
                        commission: v.commission,
                        reward: v.reward,
                        inquiry: v.inquiry,
                    })
                }
            >
                <div className="fields">
                    {Object.entries({
                        commission: "عمولة المورد %",
                        reward: "حصة الورشة %",
                        inquiry: "سعّر لي · ر.س",
                        parts: "مثال طلب بالريال",
                    }).map(([k, l]) => (
                        <label key={k}>
                            {t(l)}
                            <input
                                required
                                name={k}
                                type="number"
                                min={k === "parts" ? 1 : 0}
                                max={
                                    ["reward", "commission"].includes(k)
                                        ? 100
                                        : 100000
                                }
                                value={v[k]}
                                onChange={(e) =>
                                    set({ ...v, [k]: e.target.value })
                                }
                            />
                        </label>
                    ))}
                </div>
                {model && (
                    <div className="stack simulation">
                        {Object.entries({
                            total: "قيمة القطع قبل التوصيل",
                            supplier: "صافي المورد",
                            reward: "حافز الورشة",
                            income: "إيراد المنصة مع ورشة",
                            direct: "إيراد المنصة دون ورشة",
                        }).map(([k, l]) => (
                            <div key={k} className="between">
                                {t(l)}
                                <b data-result={k}>
                                    {money(
                                        k === "total"
                                            ? Number(v.parts) * 100
                                            : model[k],
                                    )}
                                </b>
                            </div>
                        ))}
                    </div>
                )}
                <Fields map={{ reason: t("سبب التعديل") }} required />
            </Form>
        </article>
    );
}
export function bannerDefault(k) {
    const buyer = ["workshop", "customer"].includes(k),
        staff = ["operations", "admin", "pricing", "finance", "field"].includes(
            k,
        );
    if (k === "admin")
        return {
            title: "إدارة الطلبات والعروض",
            description: "تابع الطلبات واعتمد حسابات شركاء لاتدوّر.",
            button: "الإدارة المالية",
            target: "money",
            image: "/parts.webp",
            active: 1,
        };
    return {
        title: buyer
            ? "قطعة غيارك وأنت في مكانك"
            : staff
              ? "إدارة الطلبات والعروض"
              : "طلبات جديدة، فرص أكثر",
        description: buyer
            ? "قارن عروض المحلات والمستودعات والأفراد."
            : staff
              ? "تابع الطلبات واعتمد العروض وتحقق من حالة كل قطعة."
              : "استعرض طلبات العملاء والورش وقدّم عروضك.",
        button: buyer
            ? "طلب تسعير جديد"
            : staff
              ? "متابعة الطلبات"
              : "استعراض الطلبات",
        image: "/parts.webp",
        target: buyer ? "new" : "orders",
        active: 1,
    };
}
export function Banners() {
    const { banners, run } = useApp();
    const [role, pick] = useState("workshop"),
        [image, set] = useState("");
    const b = banners.find((x) => x.role === role) || bannerDefault(role);
    return (
        <article className="stack">
            <h3>{t("بانرات الواجهات")}</h3>
            <Select
                label={t("الدور")}
                options={kinds}
                value={role}
                change={(v) => {
                    pick(v);
                    set("");
                }}
            />
            <Form
                key={role}
                submit={(d) =>
                    run("banner", { ...d, role, image: image || b.image })
                }
            >
                <Fields
                    required
                    map={{
                        title: t("العنوان الرئيسي"),
                        description: t("النص التعريفي"),
                        button: t("نص الزر"),
                    }}
                    values={b}
                />
                <Select
                    label={t("وجهة الزر")}
                    name="target"
                    value={b.target}
                    options={{
                        orders: t("الطلبات"),
                        ...([
                            "customer",
                            "workshop",
                            "operations",
                            "admin",
                        ].includes(role)
                            ? { new: t("طلب جديد") }
                            : {}),
                        offers: t("عروض الأسعار"),
                        money: t("كشف الحساب"),
                        returns: t("المرتجعات والاستبدال"),
                        account: t("حسابي"),
                        ...(role === "admin"
                            ? { settings: t("الإعدادات") }
                            : {}),
                    }}
                />
                <Select
                    name="active"
                    label={t("الحالة")}
                    value={Number(b.active)}
                    options={{ 1: t("مفعل"), 0: t("معطل") }}
                />
                <img className="preview" src={image || b.image} />
                <Upload onChange={(v) => set("/media/" + v)} />
            </Form>
        </article>
    );
}
export function WalletSummary({ compact = false }) {
    const {
        user,
        orders,
        go,
        entries,
        withdrawals = [],
        run,
        vendor,
        can,
        people = [],
        settings: s,
    } = useApp();
    const my = entries.filter((e) => e.user_id === user.id),
        pending = sum(
            orders.flatMap((o) => o.items),
            "pending",
        );
    const reserved = sum(
        withdrawals.filter(
            (w) => w.user_id === user.id && w.status === "pending",
        ),
    );
    const balance = sum(my),
        paid = -sum(my.filter((e) => e.type === "transfer"));
    if (compact)
        return (
            <button className="wallet-strip" onClick={() => go("money")}>
                <Wallet size={19} />
                {t("محفظتي المالية")}
                <b>
                    {t("إجمالي العمولات المحتسبة")}{" "}
                    {money(
                        sum(
                            my.filter((e) =>
                                ["reward", "reversal"].includes(e.type),
                            ),
                        ) + pending,
                    )}
                </b>
                <span>
                    {t("معلّق")} {money(pending)}
                </span>
                <strong>
                    {t("متاح")} {money(balance)}
                </strong>
                <ChevronLeft />
            </button>
        );
    return (
        <div className="stack">
            {(vendor || user.kind === "workshop") && (
                <>
                    <Metrics
                        rows={[
                            [t("الرصيد المتاح"), money(balance)],
                            [t("معلّق"), money(pending)],
                            [t("محجوز"), money(reserved)],
                            [t("مصروف"), money(paid)],
                        ]}
                    />
                    {s.wallet == 1 && (
                        <article>
                            <Form
                                submit={(d) => run("withdraw", d)}
                                button={t("طلب صرف")}
                            >
                                <Fields
                                    required
                                    map={{ amount: t("القيمة بالريال") }}
                                />
                            </Form>
                        </article>
                    )}
                </>
            )}
            {withdrawals.map((w) => (
                <article key={w.id}>
                    <div className="between">
                        {people.find((p) => p.id === w.user_id)?.name} #{w.id} ·{" "}
                        {money(w.amount)}
                        <Badge
                            status={w.status === "paid" ? "success" : w.status}
                        />
                    </div>
                    {w.status === "pending" && can("finance") && (
                        <Form
                            submit={(d) => run("payout", { ...d, id: w.id })}
                            button={t("تسجيل القرار")}
                        >
                            <Select
                                name="status"
                                options={{
                                    paid: t("تحويل"),
                                    rejected: t("رفض"),
                                }}
                            />
                            <Fields map={{ reference: t("مرجع التحويل") }} />
                        </Form>
                    )}
                </article>
            ))}
        </div>
    );
}
