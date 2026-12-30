import { t, Language } from "./locale";
import React, { useState } from "react";
import {
    ArrowLeft,
    ChevronLeft,
    ScanLine,
    ShieldCheck,
    Languages,
    ArrowUpLeft,
} from "lucide-react";
import {
    Logo,
    Form,
    Fields,
    PartnerFields,
    kinds,
    icons,
    useApp,
    api,
    labels,
} from "./ui";
export function Welcome() {
    const { settings: s, demo, notify, catalog } = useApp();
    const [mode, set] = useState("login"),
        [otp, pin] = useState(""),
        [phone, num] = useState(""),
        [result, show] = useState("");
    const ref = new URLSearchParams(location.search).get("ref");
    const params = new URLSearchParams(location.search);
    const [partner, pick] = useState(params.get("apply") || "shop");
    const [screen, open] = useState(
        !demo || ref || params.has("account")
            ? "login"
            : params.has("apply")
              ? partner === "all"
                  ? "track"
                  : "join"
              : "roles",
    );
    const entry = (m, k = "shop") => {
        pick(k);
        show("");
        set(m);
        open(m);
    };
    const login = async (d) => {
        const r = await api("login", d);
        if (r.otp) {
            pin(r.otp);
            num(d.phone);
        } else
            location.replace(
                "/" +
                    (ref
                        ? "?ref=" + encodeURIComponent(ref) + "#new"
                        : params.has("finance")
                          ? "#money"
                          : params.has("settings")
                            ? "#settings"
                            : params.has("account")
                              ? "#account"
                              : ""),
            );
    };
    React.useEffect(() => {
        set(screen);
        const role = params.has("staff") ? "pricing" : params.get("demo");
        if (demo && role && [...Object.keys(kinds), "shop2"].includes(role))
            login({ demo: role }).catch((e) => notify(e.message));
    }, []);
    const role = (key, label = "", cls = "") => {
        const Icon = key === "shop2" ? icons.shop : icons[key];
        return (
            <button
                key={key}
                className={cls}
                data-role={key}
                onClick={() =>
                    login({ demo: key }).catch((e) => notify(e.message))
                }
            >
                <Icon />
                <div>
                    {label || kinds[key]}
                    {key === "pricing" && (
                        <small>{t("دخول الموظف · عروض متعددة")}</small>
                    )}
                </div>
            </button>
        );
    };
    return (
        <div className="portal-entry">
            <div className="entry-head between">
                <Logo />
                <Language />
            </div>
            {screen === "roles" ? (
                <>
                    <div className="notice">
                        {t(
                            "نسخة عرض تجريبية · لا تتطلب تسجيل الدخول · استخدم بيانات افتراضية فقط",
                        )}
                    </div>
                    <h3>{t("اختر دورك")}</h3>
                    <div className="role-grid">
                        {role("pricing", "", "wide focus-card")}
                        {[
                            "workshop",
                            "customer",
                            "shop",
                            "warehouse",
                            "individual",
                            "shop2",
                        ].map((k) =>
                            role(k, k === "shop2" ? t("محل المسار") : ""),
                        )}
                        {role("admin", t("الإدارة"), "wide shade-card")}
                        <a
                            className="wide emerald"
                            href="/?demo=admin&finance=1"
                        >
                            <icons.finance />
                            {t("الإدارة المالية وكشوف الحساب")}
                            <ChevronLeft />
                        </a>
                        <a
                            className="wide shade-card"
                            href="/?demo=admin&settings=pricing"
                        >
                            <icons.admin />
                            {t("مركز التحكم والإعدادات")}
                            <ChevronLeft />
                        </a>
                    </div>
                    <h3>{t("طلب انضمام")}</h3>
                    <div className="join-grid">
                        {["shop", "warehouse", "individual"].map((k) => {
                            const Icon = icons[k];
                            return (
                                <button
                                    key={k}
                                    onClick={() => entry("join", k)}
                                >
                                    <Icon />
                                    {kinds[k]}
                                </button>
                            );
                        })}
                    </div>
                    <div className="between">
                        <button className="back" onClick={() => entry("track")}>
                            {t("متابعة طلبات الانضمام")}
                        </button>
                        <button className="back" onClick={() => entry("login")}>
                            {t("حسابي")}
                        </button>
                    </div>
                    <details>
                        <summary>{t("أدوار إضافية")}</summary>
                        <div className="role-grid">
                            {[
                                "operations",
                                "field",
                                "finance",
                                "wholesale",
                                "salvage",
                            ].map((k) => role(k))}
                        </div>
                    </details>
                </>
            ) : (
                <section className="stack">
                    {demo && (
                        <button className="back" onClick={() => open("roles")}>
                            {t("جميع الأدوار")}
                        </button>
                    )}
                    <h2>{t(s.headline)}</h2>
                    <p>{t(s.intro)}</p>
                    {mode === "login" ? (
                        <Form
                            submit={login}
                            button={
                                <>
                                    {otp
                                        ? t("تأكيد الدخول")
                                        : t("إرسال رمز التحقق")}{" "}
                                    <ArrowLeft size={18} />
                                </>
                            }
                        >
                            <h2>{otp ? t("تحقق من جوالك") : t("ابدأ طلبك")}</h2>
                            <p>
                                {ref
                                    ? t("سيُربط طلبك بالورشة عند الإرسال")
                                    : t(
                                          "أدخل رقم جوالك للمتابعة بدون كلمة مرور",
                                      )}
                            </p>
                            <label>
                                {t("رقم الجوال")}
                                <input
                                    dir="ltr"
                                    type="tel"
                                    pattern="05[0-9]{8}"
                                    required
                                    name="phone"
                                    placeholder="05X XXX XXXX"
                                    defaultValue={phone}
                                    readOnly={!!otp}
                                />
                            </label>
                            {otp && (
                                <>
                                    <label>
                                        {t("رمز التجربة ")}
                                        {otp}
                                        <input
                                            name="otp"
                                            required
                                            inputMode="numeric"
                                        />
                                    </label>
                                    <button
                                        type="button"
                                        className="soft"
                                        onClick={() => pin("")}
                                    >
                                        {t("تعديل الرقم")}
                                    </button>
                                </>
                            )}
                        </Form>
                    ) : mode === "join" ? (
                        <Form
                            submit={async (d) =>
                                show(
                                    t("رمز متابعة طلبك ") +
                                        (await api("join", d)).code,
                                )
                            }
                            button={t("إرسال طلب الانضمام")}
                        >
                            <PartnerFields v={{ kind: partner }} />
                        </Form>
                    ) : (
                        <Form
                            submit={async (d) =>
                                show(labels[(await api("track", d)).status])
                            }
                            button={t("عرض الحالة")}
                        >
                            <Fields
                                map={{
                                    code: t("رمز الطلب"),
                                    phone: t("رقم الجوال"),
                                }}
                                required
                            />
                        </Form>
                    )}
                    {result && <b>{result}</b>}
                    <small>
                        <ShieldCheck size={16} />
                        {t(" نسخة محلية للتجربة · استخدم بيانات افتراضية")}
                    </small>
                </section>
            )}
            <details>
                <summary>{t("كيف تعمل المنصة؟")}</summary>
                {catalog
                    .filter((x) => x.type === "banner")
                    .map((x) => (
                        <p key={x.id}>
                            {x.name} · {x.details}
                        </p>
                    ))}
                {["faq", "terms", "privacy", "refund", "contact"].map((k) => (
                    <p key={k}>{s[k]}</p>
                ))}
            </details>
        </div>
    );
}
