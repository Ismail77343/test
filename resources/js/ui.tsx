import { t, Language } from "./locale";
import React, { createContext, useContext, useState } from "react";
import {
    CarFront,
    Store,
    Factory,
    UserRound,
    Wrench,
    Settings,
    ShieldCheck,
    Headset,
    MapPin,
    Wallet,
    Truck,
    Recycle,
    ChevronLeft,
    ArrowUpLeft,
    Camera,
} from "lucide-react";
export const kinds = {
    customer: t("العميل"),
    workshop: t("الورشة"),
    shop: t("محل قطع الغيار"),
    warehouse: t("المستودع"),
    individual: t("مورد فرد"),
    wholesale: t("تاجر جملة"),
    salvage: t("التشليح"),
    pricing: t("مكتب التسعير"),
    operations: t("العمليات"),
    finance: t("الإدارة المالية"),
    field: t("تطوير الأعمال"),
    admin: t("مدير المنصة"),
};
export const icons = {
    customer: UserRound,
    workshop: Wrench,
    shop: Store,
    warehouse: Factory,
    individual: UserRound,
    wholesale: Truck,
    salvage: Recycle,
    pricing: Headset,
    operations: Headset,
    finance: Wallet,
    field: MapPin,
    admin: ShieldCheck,
};
export const labels = {
    exchange: t("استبدال"),
    reserve: t("حجز للسحب"),
    release: t("تحرير الحجز"),
    search: t("جاري البحث"),
    offers: t("عروض متاحة"),
    paid: t("قيد التجهيز"),
    ready: t("جاهز للاستلام"),
    shipping: t("خرج للتوصيل"),
    delivered: t("تم التسليم"),
    completed: t("مكتمل"),
    refunded: t("مسترد"),
    cancelled: t("ملغى"),
    lost: t("لم يتم الاختيار"),
    pending: t("معلّق"),
    active: t("نشط"),
    blocked: t("موقوف"),
    accepted: t("مقبول"),
    rejected: t("مرفوض"),
    open: t("مفتوح"),
    failed: t("فشل"),
    success: t("ناجح"),
    void: t("ملغى"),
    sale: t("مستحق بيع"),
    reward: t("مكافأة"),
    reversal: t("عكس مستحق"),
    transfer: t("تحويل"),
    credit: t("رصيد تجريبي"),
    debit: t("شراء بالرصيد"),
    refund: t("استرداد"),
    purchase: t("شراء"),
    inquiry: t("تسعير"),
    message: t("مراسلة"),
    issue: t("بلاغ"),
    return: t("استرجاع"),
    note: t("ملاحظة داخلية"),
    price: t("تسعير"),
    finance: t("مالية"),
    field: t("ميداني"),
    operate: t("عمليات"),
    manage: t("إدارة"),
    pickup: t("استلام"),
    delivery: t("توصيل"),
};
export const AppContext = createContext<any>(null);
export const useApp = () => useContext(AppContext);
export const money = (v: number) =>
    ((v || 0) / 100).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }) + t(" ر.س");
export const sum = (a: any[], k = "amount") =>
    a.reduce((s, x) => s + Number(x[k] || 0), 0);
export async function api(path: string, body?: any) {
    const res = await fetch("/api/v1/" + path, {
        method: body ? "POST" : "GET",
        headers: {
            Accept: "application/json",
            "X-CSRF-TOKEN": document.querySelector<HTMLMetaElement>(
                "meta[name=csrf-token]",
            ).content,
            ...(body instanceof FormData
                ? {}
                : { "Content-Type": "application/json" }),
        },
        body: body instanceof FormData ? body : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok)
        throw Error(
            res.status === 404
                ? t("تعذّر العثور على البيانات المطلوبة")
                : res.status === 429
                  ? t("حاول بعد دقيقة")
                  : res.status === 419
                    ? t("انتهت الجلسة، أعد تحميل الصفحة")
                    : res.status >= 500
                      ? t("تعذر إتمام العملية")
                      : data.message || t("تحقق من البيانات"),
        );
    return data;
}
export function Logo() {
    const { settings: s } = useApp();
    return (
        <div className="logo">
            {s.logo ? (
                <img src={s.logo} />
            ) : (
                <span>
                    <svg
                        viewBox="0 0 36 42"
                        width="32"
                        height="36"
                        fill="currentColor"
                    >
                        <path d="M18 41C9 34 1 27 1 17a17 17 0 1 1 34 0c0 10-8 17-17 24Z" />
                        <path fill="white" d="M18 6 28 12V23L18 29 8 23V12Z" />
                        <circle cx="18" cy="17.5" r="5.5" />
                    </svg>
                </span>
            )}
            {t(s.name)}
        </div>
    );
}
export function Badge({ status }) {
    return (
        <span className={"badge " + status}>{labels[status] || status}</span>
    );
}
export function Fields({ map, values = {}, required = false }: any) {
    return (
        <div className="fields">
            {Object.entries(map).map(([k, l]: any) => (
                <label key={k}>
                    {l}
                    <input
                        name={k}
                        required={required}
                        defaultValue={values[k] ?? ""}
                        type={typeof values[k] === "number" ? "number" : "text"}
                        step="any"
                    />
                </label>
            ))}
        </div>
    );
}
export function Select({ name, options, value, label, change }: any) {
    return (
        <label>
            {label}
            <select
                name={name}
                defaultValue={value}
                onChange={(e) => change?.(e.target.value)}
            >
                {Object.entries(options).map(([v, l]: any) => (
                    <option value={v} key={v}>
                        {l}
                    </option>
                ))}
            </select>
        </label>
    );
}
export function Form({
    submit,
    children,
    button = t("حفظ"),
    className = "",
}: any) {
    const [busy, set] = useState(false);
    const { notify } = useApp();
    return (
        <form
            className={"stack " + className}
            onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                set(true);
                try {
                    const f = new FormData(e.currentTarget);
                    await submit(Object.fromEntries(f), f);
                } catch (err) {
                    notify(err.message);
                } finally {
                    set(false);
                }
            }}
        >
            {children}
            {button && (
                <button disabled={busy}>{busy ? t("لحظة…") : button}</button>
            )}
        </form>
    );
}
export function Upload({ name = "photo", onChange }: any) {
    const { notify } = useApp();
    const [path, set] = useState("");
    return (
        <label className="upload">
            <Camera size={17} />
            {path ? t("تم رفع الصورة") : t("إرفاق صورة")}
            <input type="hidden" name={name} value={path} />
            <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                    const f = new FormData();
                    if (!e.target.files.length) return;
                    if (e.target.files[0].size > 12 * 1024 * 1024) {
                        notify(t("الحد الأقصى 12 ميجابايت"));
                        return;
                    }
                    f.append("file", e.target.files[0]);
                    try {
                        const r = await api("upload", f);
                        set(r.path);
                        onChange?.(r.path);
                    } catch (err) {
                        notify(err.message);
                    }
                }}
            />
        </label>
    );
}
export function PartnerFields({ v = {} }: any) {
    return (
        <>
            <Fields
                map={{
                    name: t("الاسم"),
                    phone: t("رقم الجوال"),
                    city: t("المدينة"),
                }}
                values={v}
                required
            />
            <Select
                name="kind"
                value={v.kind}
                label={t("نوع المنشأة")}
                options={Object.fromEntries(Object.entries(kinds).slice(1, 7))}
            />
            <Fields
                map={{
                    address: t("العنوان"),
                    brands: t("الماركات (فاصلة إنجليزية)"),
                    specialty: t("التخصص"),
                    license: t("رقم الترخيص"),
                    hours: t("أوقات العمل"),
                    iban: t("IBAN تجريبي"),
                }}
            />
        </>
    );
}
export function Metrics({ rows }) {
    return (
        <div className="metrics">
            {rows.map(([k, v]) => (
                <article key={k}>
                    <small>{k}</small>
                    <strong>{v}</strong>
                </article>
            ))}
        </div>
    );
}
export function Empty() {
    return <div className="empty">{t("لا توجد بيانات هنا حتى الآن")}</div>;
}
export function LinkRow({ children, onClick }) {
    return (
        <button className="row link" onClick={onClick}>
            {children}
            <ChevronLeft size={17} />
        </button>
    );
}
