import { t, Language } from "./locale";
import React, { useState } from "react";
import {
    useApp,
    Form,
    Fields,
    Select,
    Upload,
    PartnerFields,
    Badge,
    Empty,
    Metrics,
    money,
    sum,
    labels,
    kinds,
    api,
} from "./ui";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Download, ArrowUpLeft } from "lucide-react";
const configuration = {
    "هوية المنصة": {
        name: t("اسم المنصة"),
        color: t("اللون الأساسي HEX"),
        logo: t("رابط الشعار"),
        headline: t("العنوان الرئيسي"),
        intro: t("النص التعريفي"),
    },
    "المحتوى والسياسات": {
        terms: t("شروط الاستخدام"),
        faq: t("الأسئلة الشائعة"),
        contact: t("معلومات التواصل"),
        privacy: t("الخصوصية"),
        refund: t("الاسترجاع"),
        returnDays: t("مهلة الإرجاع بالأيام"),
    },
    "التسعير والعمولات": {
        fixed: t("رسوم الشراء الثابتة"),
        fee: t("رسوم الشراء %"),
        margin: t("هامش التسعير %"),
        inquiry: t("رسوم التسعير"),
        shipping: t("رسوم التوصيل"),
        tax: t("الضريبة %"),
        commission: t("عمولة المورد %"),
        coupon: t("رمز الخصم"),
        discount: t("نسبة الخصم %"),
    },
    "حوافز الورش": {
        reward: t("نسبة الورشة %"),
        threshold: t("حد المكافآت الشهرية للترقية بالريال"),
        bonus: t("نسبة الشريحة الأعلى %"),
    },
    "توجيه الطلبات": {
        hours: t("صلاحية العرض بالساعات"),
        limit: t("عدد الموردين"),
        sla: t("زمن الرد المستهدف"),
        expand: t("التوسع بعد (دقائق)"),
        radius: t("النطاق (كم)"),
    },
    "الخدمات والتنبيهات": { template: t("قالب الإشعار {id} {message}") },
};
export function Settings() {
    const { settings: s, run } = useApp();
    return (
        <div className="stack narrow">
            {Object.entries(configuration).map(([k, v], i) => (
                <article
                    key={
                        k + JSON.stringify(Object.keys(v).map((key) => s[key]))
                    }
                >
                    <h3>{t(k)}</h3>
                    <Form submit={(d) => run("settings", d)}>
                        <Fields map={v} values={s} />
                        {i === 0 && (
                            <Select
                                name="font"
                                label={t("الخط")}
                                options={{
                                    Tajawal: "Tajawal",
                                    "IBM Plex Sans Arabic":
                                        "IBM Plex Sans Arabic",
                                }}
                                value={s.font}
                            />
                        )}
                        {(i === 2 || i === 3) && (
                            <Fields
                                required
                                map={{ reason: t("سبب التعديل") }}
                            />
                        )}
                        {i === 0 && (
                            <Upload
                                onChange={(v) =>
                                    run("settings", { logo: "/media/" + v })
                                }
                            />
                        )}
                        {i === 4 && (
                            <Select
                                name="priority"
                                label={t("الأولوية")}
                                value={s.priority}
                                options={{
                                    distance: t("المسافة"),
                                    speed: t("الاستجابة"),
                                    rating: t("التقييم"),
                                }}
                            />
                        )}
                        {i === 5 && (
                            <div className="fields">
                                {Object.entries({
                                    sound: t("صوت التنبيهات"),
                                    sharing: t("مشاركة رمز الورشة"),
                                    delivery: t("التوصيل"),
                                    messages: t("الرسائل التجريبية"),
                                    wallet: t("الرصيد المحلي"),
                                    payments: t("الدفع التجريبي"),
                                }).map(([key, l]) => (
                                    <Select
                                        key={key}
                                        name={key}
                                        label={l}
                                        value={s[key]}
                                        options={{ 1: t("مفعل"), 0: t("معطل") }}
                                    />
                                ))}
                            </div>
                        )}
                    </Form>
                </article>
            ))}
        </div>
    );
}
export function Roles() {
    const { roles, run } = useApp();
    return (
        <div className="stack">
            <article>
                <h3>{t("إضافة موظف")}</h3>
                <Form submit={(d) => run("employee", d)}>
                    <Fields
                        map={{ name: t("الاسم"), phone: t("الجوال") }}
                        required
                    />
                    <Select
                        name="kind"
                        options={{
                            pricing: t("تسعير"),
                            operations: t("عمليات"),
                            finance: t("مالية"),
                            field: t("تطوير الأعمال"),
                        }}
                    />
                </Form>
            </article>
            {["pricing", "operations", "finance", "field"].map((role) => (
                <article key={role}>
                    <h3>{kinds[role]}</h3>
                    <Form
                        submit={(_, f) =>
                            run("role", {
                                role,
                                permissions: f.getAll("permissions"),
                            })
                        }
                    >
                        <div className="row wrap">
                            {["price", "operate", "finance", "field"].map(
                                (p) => (
                                    <label className="check" key={p}>
                                        <input
                                            name="permissions"
                                            value={p}
                                            type="checkbox"
                                            defaultChecked={roles[
                                                role
                                            ].includes(p)}
                                        />
                                        {labels[p]}
                                    </label>
                                ),
                            )}
                        </div>
                    </Form>
                </article>
            ))}
        </div>
    );
}
const types = {
    vehicle: t("السيارات والطرازات"),
    part: t("القطع وOEM"),
    category: t("التصنيفات"),
    city: t("المدن"),
    stock: t("المخزون"),
    position: t("مواضع القطع"),
    trim: t("فئات السيارات"),
    banner: t("البنرات النصية"),
};
export function Catalog() {
    const { catalog, run, notify } = useApp();
    const [type, change] = useState("vehicle");
    const records = catalog.filter((x) => x.type === type);
    return (
        <div className="stack">
            <article className="stack">
                <Select label={t("القسم")} options={types} change={change} />
                <Form
                    key={type}
                    submit={(d) => run("catalog", { ...d, type, active: true })}
                    button={t("إضافة أو تحديث")}
                >
                    <Fields
                        map={{
                            name: t("الاسم"),
                            details: t("التفاصيل أو الطرازات مفصولة بفاصلة"),
                        }}
                    />
                </Form>
                <label>
                    {t("استيراد CSV أو Excel (عمودان، الاسم والتفاصيل)")}
                    <input
                        type="file"
                        accept=".csv,.xlsx"
                        onChange={async (e) => {
                            const file = e.target.files[0];
                            if (!file) return;
                            const f = new FormData();
                            f.append("file", file);
                            f.append("type", type);
                            await run("import", f);
                        }}
                    />
                </label>
                <Export
                    rows={records.map(({ name, details }) => ({
                        name,
                        details,
                    }))}
                />
            </article>
            {records.map((x) => (
                <article key={x.id}>
                    <div className="between">
                        <b>{x.name}</b>
                        <button
                            className="soft"
                            onClick={() =>
                                run("catalog", { ...x, active: !x.active })
                            }
                        >
                            {x.active ? t("تعطيل") : t("تفعيل")}
                        </button>
                    </div>
                    <Form submit={(d) => run("catalog", { ...x, ...d })}>
                        <Fields map={{ details: t("التفاصيل") }} values={x} />
                    </Form>
                </article>
            ))}
        </div>
    );
}
export function People() {
    const { people, can, run, visits, notify } = useApp();
    const [q, set] = useState("");
    return (
        <div className="stack">
            {can("field") && (
                <article>
                    <details>
                        <summary>{t("تسجيل شريك ميداني")}</summary>
                        <Form
                            submit={async (d) => {
                                const x = await run("join", d);
                                if (x) notify(t("رمز المتابعة ") + x.code);
                            }}
                        >
                            <PartnerFields />
                        </Form>
                    </details>
                </article>
            )}
            <input
                placeholder={t("بحث بالاسم أو الجوال أو نوع الحساب")}
                onChange={(e) => set(e.target.value)}
            />
            {people
                .filter((p) =>
                    [p.name, p.phone, kinds[p.kind], labels[p.status]]
                        .join(" ")
                        .includes(q),
                )
                .sort(
                    (a, b) =>
                        Number(b.status === "pending") -
                        Number(a.status === "pending"),
                )
                .map((p) => (
                    <article key={p.id}>
                        <details>
                            <summary>
                                {p.name} · {kinds[p.kind]}{" "}
                                <Badge status={p.status} />
                            </summary>
                            <p>
                                {p.phone} · {p.city} · {p.code}
                            </p>
                            <p>
                                {p.profile?.license} {p.profile?.specialty}{" "}
                                {p.iban}
                            </p>
                            {can("manage") && p.kind !== "admin" && (
                                <Form
                                    submit={(d) =>
                                        run("account", { user: p.id, ...d })
                                    }
                                >
                                    <Fields
                                        map={{
                                            name: t("الاسم"),
                                            city: t("المدينة"),
                                            address: t("العنوان"),
                                            brands: t("الماركات"),
                                            hours: t("أوقات العمل"),
                                            km: t("المسافة التقديرية"),
                                            ...(p.kind === "workshop"
                                                ? { reward: t("نسبة الورشة %") }
                                                : {
                                                      margin: t(
                                                          "هامش التسعير %",
                                                      ),
                                                      commission:
                                                          t("عمولة المورد %"),
                                                  }),
                                        }}
                                        values={{ ...p, ...p.profile }}
                                    />
                                    <Select
                                        label={t("حالة الحساب")}
                                        name="status"
                                        value={p.status}
                                        options={{
                                            active: t("اعتماد وتفعيل"),
                                            blocked: t("إيقاف"),
                                            pending: t("مراجعة"),
                                        }}
                                    />
                                    <label className="check">
                                        <input type="checkbox" name="rotate" />
                                        {t(" استبدال رمز المشاركة")}
                                    </label>
                                </Form>
                            )}
                            {can("field") && (
                                <>
                                    <Form
                                        submit={(d) =>
                                            run("visit", {
                                                ...d,
                                                partner: p.id,
                                            })
                                        }
                                        button={t("تسجيل زيارة")}
                                    >
                                        <Fields
                                            map={{
                                                location: t(
                                                    "الموقع أو الإحداثيات",
                                                ),
                                                note: t("ملخص الزيارة"),
                                            }}
                                            required
                                        />
                                        <Upload name="document" />
                                    </Form>
                                    {visits
                                        .filter((v) => v.partner === p.id)
                                        .map((v) => (
                                            <p key={v.id}>
                                                {v.created_at} · {v.note} ·{" "}
                                                {v.location}{" "}
                                                {v.document && (
                                                    <a
                                                        href={
                                                            "/media/" +
                                                            v.document
                                                        }
                                                    >
                                                        {t("المرفق")}
                                                    </a>
                                                )}
                                            </p>
                                        ))}
                                </>
                            )}
                        </details>
                    </article>
                ))}
        </div>
    );
}
export function Account({ qrOnly = false }) {
    const { user: u, run, notify, settings } = useApp();
    const link = location.origin + "/?ref=" + u.code;
    return (
        <div className={qrOnly ? "stack narrow qr-only" : "stack narrow"}>
            {settings.sharing == 1 && u.kind === "workshop" && (
                <article className="stack center">
                    <h3>{t("رمز مشاركة الورشة")}</h3>
                    <QRCodeSVG value={link} size={190} />
                    <code>{u.code}</code>
                    <button
                        className="soft"
                        onClick={() => {
                            navigator.clipboard.writeText(link);
                            notify(t("تم نسخ الرابط"));
                        }}
                    >
                        <Copy />
                        {t(" نسخ الرابط")}
                    </button>
                    <button
                        onClick={() => {
                            const blob = new Blob(
                                [
                                    document.querySelector(".center svg")
                                        .outerHTML,
                                ],
                                { type: "image/svg+xml" },
                            );
                            download(blob, "workshop.svg");
                        }}
                    >
                        <Download />
                        {t(" تنزيل الرمز")}
                    </button>
                </article>
            )}
            <article>
                <h3>
                    {kinds[u.kind]} · {u.phone}
                </h3>
                <Form submit={(d) => run("profile", d)}>
                    <Fields
                        map={{
                            name: t("الاسم"),
                            city: t("المدينة"),
                            address: t("عنوان الاستلام"),
                            ...(u.kind !== "customer"
                                ? {
                                      brands: t("الماركات"),
                                      specialty: t("التخصص"),
                                      hours: t("ساعات العمل"),
                                      contact: t("التواصل"),
                                      iban: t("IBAN تجريبي"),
                                  }
                                : {}),
                        }}
                        values={{ ...u, ...u.profile }}
                    />
                    {u.kind !== "customer" && (
                        <Select
                            label={t("استقبال الطلبات")}
                            name="open"
                            value={Number(u.profile?.open ?? 1)}
                            options={{ 1: t("متاح"), 0: t("مغلق") }}
                        />
                    )}
                </Form>
            </article>
        </div>
    );
}
function download(blob, name) {
    const el = document.createElement("a");
    el.href = URL.createObjectURL(blob);
    el.download = name;
    el.click();
    setTimeout(() => URL.revokeObjectURL(el.href), 500);
}
export function Export({ rows }) {
    if (!rows.length) return null;
    return (
        <div className="row">
            {["csv", "xlsx"].map((ext) => (
                <button
                    className="soft"
                    key={ext}
                    onClick={async () => {
                        const r = await fetch("/api/v1/export/" + ext, {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                "X-CSRF-TOKEN":
                                    document.querySelector<HTMLMetaElement>(
                                        "meta[name=csrf-token]",
                                    ).content,
                            },
                            body: JSON.stringify({ rows }),
                        });
                        if (r.ok) download(await r.blob(), "latdawwar." + ext);
                    }}
                >
                    <Download />
                    {ext.toUpperCase()}
                </button>
            ))}
        </div>
    );
}
export function Money() {
    const {
        orders,
        vendor,
        user,
        entries,
        people = [],
        payments = [],
        can,
        run,
    } = useApp();
    const [id, set] = useState("");
    const items = entries.filter((e) => !id || e.user_id == id);
    const name = (id) => people.find((p) => p.id === id)?.name;
    return (
        <div className="stack">
            {(vendor || user.kind === "workshop") && (
                <article>
                    <small>{t("مستحقات معلقة حتى التسليم")}</small>
                    <strong>
                        {money(
                            sum(
                                orders.flatMap((o) => o.items),
                                "pending",
                            ),
                        )}
                    </strong>
                </article>
            )}
            <Metrics
                rows={[
                    [
                        can("finance") ? t("صافي الأرصدة") : t("الرصيد"),
                        money(sum(items)),
                    ],
                    [
                        t("التحويلات"),
                        money(-sum(items.filter((e) => e.type === "transfer"))),
                    ],
                    [
                        t("المكافآت"),
                        money(sum(items.filter((e) => e.type === "reward"))),
                    ],
                ]}
            />
            {can("finance") && (
                <article className="stack">
                    <Select
                        label={t("كشف حساب")}
                        change={set}
                        options={{
                            "": t("جميع الحسابات"),
                            ...Object.fromEntries(
                                people.map((p) => [p.id, p.name]),
                            ),
                        }}
                    />
                    {id && (
                        <Form
                            submit={(d) => run("settle", { ...d, user: id })}
                            button={t("تسجيل تحويل تجريبي")}
                        >
                            <Fields
                                map={{
                                    amount: t("القيمة بالريال"),
                                    reference: t("مرجع التحويل"),
                                }}
                                required
                            />
                        </Form>
                    )}
                </article>
            )}
            <article className="stack">
                <h3>{t("كشف الحساب")}</h3>
                <Export rows={items} />
                {!items.length && <Empty />}
                {items.map((e) => (
                    <div className="between line" key={e.id}>
                        <div>
                            <b>
                                {labels[e.type]} {name(e.user_id)}
                            </b>
                            <small>
                                {e.reference} · {e.created_at}
                            </small>
                        </div>
                        <strong dir="ltr">{money(e.amount)}</strong>
                    </div>
                ))}
            </article>
            {!!payments.length && (
                <article className="stack">
                    <h3>{t("المدفوعات والاستردادات")}</h3>
                    <Export rows={payments} />
                    {payments.map((p) => (
                        <div key={p.id} className="between line">
                            <div>
                                #{p.order_id} · {labels[p.category]}
                                <small>{p.reference}</small>
                            </div>
                            <Badge status={p.status} />
                            <b>{money(p.amount)}</b>
                        </div>
                    ))}
                </article>
            )}
        </div>
    );
}
export function Reports() {
    const { orders, people = [], payments = [], can } = useApp();
    const [city, set] = useState(""),
        [date, since] = useState(""),
        [employee, assign] = useState("");
    const list = orders.filter(
        (o) =>
            (!city || o.city === city) &&
            o.created_at >= date &&
            (!employee || o.employee == employee),
    );
    const lines = list.flatMap((o) => o.items),
        quotes = lines.flatMap((i) => i.quotes),
        sales = lines.filter((i) => i.chosen && i.status !== "refunded"),
        net = sum(
            payments.filter(
                (p) =>
                    p.status === "success" &&
                    list.some((o) => o.id === p.order_id),
            ),
        );
    const margin = sales.reduce(
        (a, i) =>
            a +
            (i.allocation?.total || 0) -
            (i.allocation?.shipping || 0) -
            (i.allocation?.tax || 0) -
            (i.allocation?.supplier || 0) -
            (i.allocation?.reward || 0),
        0,
    );
    const rows = list.map((o) => ({
        id: o.id,
        city: o.city,
        vehicle: o.make + " " + o.model,
        status: labels[o.status],
        parts: o.items.length,
        offers: o.items.flatMap((i) => i.quotes).length,
        date: o.created_at,
    }));
    const costs = sales.reduce(
        (a, i) =>
            a + (i.allocation?.supplier || 0) + (i.allocation?.reward || 0),
        0,
    );
    return (
        <div className="stack">
            <article className="fields">
                <label>
                    {t("من تاريخ")}
                    <input
                        type="date"
                        onChange={(e) => since(e.target.value)}
                    />
                </label>
                <label>
                    {t("المدينة")}
                    <input onChange={(e) => set(e.target.value)} />
                </label>
                <Select
                    label={t("الموظف")}
                    change={assign}
                    options={{
                        "": t("الكل"),
                        ...Object.fromEntries(
                            people
                                .filter((p) =>
                                    ["operations", "admin"].includes(p.kind),
                                )
                                .map((p) => [p.id, p.name]),
                        ),
                    }}
                />
            </article>
            <Metrics
                rows={[
                    [t("عدد الطلبات"), list.length],
                    [t("العروض"), quotes.length],
                    [
                        t("التحويل للشراء"),
                        Math.round(
                            (100 * list.filter((o) => o.bill).length) /
                                (list.length || 1),
                        ) + "%",
                    ],
                ]}
            />
            {can("finance") && (
                <Metrics
                    rows={[
                        [t("هامش المساهمة"), money(margin)],
                        [t("صافي المدفوعات الخارجية"), money(net)],
                        [t("مستحقات ومكافآت"), money(costs)],
                        [
                            t("قيمة القطع المباعة"),
                            money(
                                sales.reduce(
                                    (a, i) =>
                                        a +
                                        (i.quotes.find((q) => q.id === i.chosen)
                                            ?.price || 0) *
                                            i.qty,
                                    0,
                                ),
                            ),
                        ],
                    ]}
                />
            )}
            <article className="stack">
                <h3>{t("أداء الموردين")}</h3>
                {people
                    .filter((p) => quotes.some((q) => q.supplier === p.id))
                    .map((p) => {
                        const n = quotes.filter(
                            (q) => q.supplier === p.id,
                        ).length;
                        return (
                            <div key={p.id}>
                                {p.name} · {n}
                                {t(" عروض · ")}
                                {
                                    sales.filter((i) =>
                                        i.quotes.some(
                                            (q) =>
                                                q.id === i.chosen &&
                                                q.supplier === p.id,
                                        ),
                                    ).length
                                }
                                {t(" فوز")}
                                <progress max={quotes.length} value={n} />
                            </div>
                        );
                    })}
            </article>
            <article className="stack">
                <h3>{t("تحليل أسعار القطع")}</h3>
                {Array.from(new Set<string>(lines.map((i) => i.name))).map(
                    (name) => {
                        const prices = lines
                            .filter((i) => i.name === name)
                            .flatMap((i) => i.quotes.map((q) => q.price));
                        if (!prices.length) return null;
                        const avg =
                            prices.reduce((a, b) => a + b, 0) / prices.length;
                        return (
                            <div key={name} className="line">
                                <b>{name}</b>
                                <p>
                                    {t("أدنى ")}
                                    {money(Math.min(...prices))}
                                    {t(" · متوسط ")}
                                    {money(avg)}
                                    {t(" · أعلى ")}
                                    {money(Math.max(...prices))}
                                </p>
                                {prices.some(
                                    (p) => Math.abs(p - avg) > avg * 0.35,
                                ) && <Badge status={t("تفاوت مرتفع")} />}
                            </div>
                        );
                    },
                )}
            </article>
            <Export rows={rows} />
        </div>
    );
}
