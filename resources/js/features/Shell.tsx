import { Desk, Finance, Cases } from "./Desk";
import React, { useEffect, useState, useRef } from "react";
import {
    LayoutGrid,
    ClipboardList,
    Tag,
    PackageCheck,
    Wallet,
    QrCode,
    Users,
    UserRound,
    PackageOpen,
    Bell,
    ChevronDown,
    ArrowLeft,
    Plus,
    VolumeX,
    Volume2,
    X,
    Settings,
    ShieldCheck,
    Headset,
    Filter,
    ChevronLeft,
    MapPin,
} from "lucide-react";
import { Language, t } from "../locale";
import {
    useApp,
    kinds,
    Logo,
    api,
    money,
    sum,
    icons,
    Empty,
    labels,
} from "../ui";
import { Orders, OrderList, NewOrder } from "../Orders";
import {
    Account,
    Money,
    Reports,
    People,
    Roles,
    Catalog,
    Settings as Config,
} from "../Admin";
import {
    bannerDefault,
    Branches,
    Banners,
    Simulator,
    WalletSummary,
} from "./Controls";
import { Activity } from "./Activity";
import { QRCodeSVG } from "qrcode.react";
function Modal({ title, close, children }) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        ref.current.showModal();
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = prev;
        };
    }, []);
    return (
        <dialog
            ref={ref}
            onCancel={close}
            onClick={(e) => {
                if (e.target === ref.current) close();
            }}
        >
            <div>
                <div className="between dialoghead">
                    <h3>{title}</h3>
                    <button aria-label={t("إغلاق")} onClick={close}>
                        <X />
                    </button>
                </div>
                {children}
            </div>
        </dialog>
    );
}
function Alerts() {
    const { notices } = useApp(),
        sound = useRef<AudioContext | null>(null),
        last = useRef(notices[0]?.id || 0);
    const [on, set] = useState(false);
    function tone() {
        const c = sound.current;
        if (!c) return;
        const o = c.createOscillator(),
            g = c.createGain();
        g.gain.value = 0.06;
        o.frequency.value = 720;
        o.connect(g);
        g.connect(c.destination);
        o.start();
        g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.25);
        o.stop(c.currentTime + 0.3);
    }
    useEffect(() => {
        if (notices[0]?.id > last.current) {
            last.current = notices[0].id;
            if (on) tone();
        }
    }, [notices, on]);
    useEffect(
        () => () => {
            sound.current?.close();
        },
        [],
    );
    return (
        <div className="sound">
            <div className="row">
                {on ? <Volume2 /> : <VolumeX />}
                <div>
                    <b>{t("صوت التنبيهات")}</b>
                    <small>
                        {on
                            ? t("الصوت مفعل")
                            : t("اضغط لتفعيل التنبيه الصوتي في هذه الصفحة.")}
                    </small>
                </div>
            </div>
            <button
                onClick={async () => {
                    if (!on) {
                        sound.current ??= new AudioContext();
                        await sound.current.resume();
                        tone();
                    }
                    set(!on);
                }}
            >
                {on ? <VolumeX /> : <Volume2 />}
                {t(on ? "كتم الصوت" : "تفعيل الصوت")}
            </button>
        </div>
    );
}
function Home() {
    const {
        orders,
        user: u,
        banners,
        go,
        settings: s,
        entries,
        can,
        vendor,
    } = useApp();
    const b = banners.find((x) => x.role === u.kind) || bannerDefault(u.kind);
    const workshop = u.kind === "workshop";
    const mine = workshop ? orders.filter((o) => o.isOwner) : orders;
    const refs = orders.filter((o) => !o.isOwner);
    const [filter, set] = useState("");
    const rewards = (rows) =>
        money(
            sum(
                entries.filter(
                    (e) =>
                        ["reward", "reversal"].includes(e.type) &&
                        rows.some((o) =>
                            o.items.some((i) => i.id === e.item_id),
                        ),
                ),
            ),
        );
    const requests = mine.filter((o) => !filter || o.status === filter);
    const KPI = [ClipboardList, Bell, Tag, PackageCheck];
    const overdue = orders.filter(
        (o) =>
            o.status === "search" &&
            Date.now() - Date.parse(o.created_at.replace(" ", "T") + "+03:00") >
                s.sla * 60000,
    );
    const issues = orders.filter((o) =>
        o.items.some((i) => i.tickets.some((k) => k.status === "open")),
    );
    return (
        <div className="stack">
            {u.kind !== "customer" && <Branches />}
            {can("operate") && (
                <div className="row wrap">
                    <button className="back" onClick={() => go("issues")}>
                        {t("البلاغات المفتوحة")} ({issues.length})
                    </button>
                    <button className="back" onClick={() => go("late")}>
                        {t("طلبات متأخرة بلا عرض")} ({overdue.length})
                    </button>
                </div>
            )}
            {workshop && (
                <>
                    {s.wallet == 1 && <WalletSummary compact />}
                    <div className="twins">
                        {[
                            [mine, "طلباتي", "حوافز الشراء", "orders"],
                            [
                                refs,
                                "طلبات عملائي",
                                "عمولات الإحالة",
                                "referrals",
                            ],
                        ].map(([rows, title, caption, target]: any) => (
                            <button key={target} onClick={() => go(target)}>
                                <div>
                                    {t(title)} <b>{rows.length}</b>
                                    <small>
                                        {t(caption)} · {rewards(rows)}
                                    </small>
                                </div>
                                <ChevronLeft />
                            </button>
                        ))}
                    </div>
                </>
            )}
            {b.active == 1 && (
                <section
                    className="parts"
                    style={{ backgroundImage: 'url("' + b.image + '")' }}
                >
                    <div>
                        <h1>
                            {b.title === "طلبات جديدة، فرص أكثر" ? (
                                <>
                                    {t("طلبات جديدة،")} <em>{t("فرص أكثر")}</em>
                                </>
                            ) : b.title === "قطعة غيارك وأنت في مكانك" ? (
                                <>
                                    {t("قطعة غيارك")}{" "}
                                    <em>{t("وأنت في مكانك")}</em>
                                </>
                            ) : (
                                t(b.title)
                            )}
                        </h1>
                        <p>{t(b.description)}</p>
                        <button onClick={() => go(b.target)}>
                            <Plus />
                            {t(b.button)}
                        </button>
                    </div>
                </section>
            )}
            {workshop && <h3>{t("ملخص طلباتي")}</h3>}
            <div className="totals">
                {[
                    ["", "إجمالي الطلبات"],
                    ["search", "بانتظار العروض"],
                    ["offers", "عروض متاحة"],
                    ["completed", "طلبات مكتملة"],
                ].map(([status, label], idx) => {
                    const Icon = KPI[idx];
                    return (
                        <button
                            className={filter === status ? "chosen" : ""}
                            key={label}
                            onClick={() => set(status)}
                        >
                            <Icon />
                            <div>
                                {t(label)}
                                <strong>
                                    {
                                        mine.filter(
                                            (o) =>
                                                !status || o.status === status,
                                        ).length
                                    }
                                </strong>
                            </div>
                        </button>
                    );
                })}
            </div>
            <div className="between">
                <h3>{t("أحدث طلباتي")}</h3>
                <label className="row">
                    <Filter size={16} />
                    <select
                        aria-label={t("تصفية")}
                        value={filter}
                        onChange={(e) => set(e.target.value)}
                    >
                        <option value="">{t("تصفية")}</option>
                        {Array.from(
                            new Set<string>(mine.map((o) => o.status)),
                        ).map((k) => (
                            <option key={k} value={k}>
                                {labels[k]}
                            </option>
                        ))}
                    </select>
                </label>
            </div>
            <OrderList orders={requests.slice(0, 5)} />
            <button className="back" onClick={() => go("orders")}>
                {t("عرض جميع الطلبات")}
                <ArrowLeft />
            </button>
        </div>
    );
}
function Center() {
    const { go, route, settings: s } = useApp();
    const tab = route.split("/")[1] || "pricing";
    const pages = {
        pricing: [
            "الرسوم والمحاكي",
            <Simulator key={s.commission + "-" + s.reward + "-" + s.inquiry} />,
        ],
        identity: ["الهوية والمحتوى", <Config />],
        banners: ["بانرات الواجهات", <Banners />],
        branches: ["المواقع والخرائط", <Branches />],
        staff: ["الموظفون والصلاحيات", <Roles />],
        partners: ["الورش والموردون", <People />],
        qr: ["ملصقات QR", <Stickers />],
        catalog: ["السيارات والقطع", <Catalog />],
        audit: ["سجل التعديلات", <Activity audit />],
    };
    return (
        <div className="stack">
            <h2>{t("مركز التحكم")}</h2>
            <small>{t("مالك المنصة")}</small>
            <div className="switches">
                {Object.entries(pages).map(([k, [l]]) => (
                    <button
                        key={k}
                        onClick={() => go("settings/" + k)}
                        className={k === tab ? "" : "soft"}
                    >
                        {t(String(l))}
                    </button>
                ))}
            </div>
            <div className="narrow">{pages[tab]?.[1] || pages.pricing[1]}</div>
        </div>
    );
}
function Stickers() {
    const { people, settings } = useApp();
    if (settings.sharing != 1) return <Empty />;
    return (
        <div className="stack">
            <button onClick={() => window.print()}>{t("طباعة")}</button>
            {people
                .filter((p) => p.kind === "workshop" && p.status === "active")
                .map((p) => (
                    <article key={p.id} className="stack center sticker">
                        <Logo />
                        <h3>{p.name}</h3>
                        <QRCodeSVG
                            value={location.origin + "/?ref=" + p.code}
                            size={200}
                        />
                        {p.code}
                    </article>
                ))}
        </div>
    );
}
export function Shell() {
    const [switching, switchRole] = useState(false);
    const app = useApp(),
        {
            user: u,
            go,
            route,
            orders,
            can,
            vendor,
            limited,
            settings: s,
            notices,
        } = app;
    const [page, id] = route.split("/"),
        [drop, open] = useState(false);
    const workshop = u.kind === "workshop",
        buyer = workshop || u.kind === "customer",
        admin = can("manage"),
        Icon = icons[u.kind];
    const logout = async (url = "/") => {
        await api("logout", {});
        location.replace(url);
    };
    const nav: any[] = [
        ["dashboard", "الرئيسية", LayoutGrid],
        [
            "orders",
            workshop ? "طلباتي" : vendor ? "طلبات التسعير" : "الطلبات",
            ClipboardList,
        ],
        ...(workshop ? [["referrals", "طلبات عملائي", Users]] : []),
        ["offers", vendor ? "عروضي" : "عروض الأسعار", Tag],
        ...(vendor || (!workshop && buyer)
            ? [["sales", vendor ? "المبيعات" : "المشتريات", PackageCheck]]
            : []),
        ...(workshop && s.wallet == 1 ? [["money", "محفظتي", Wallet]] : []),
        ...(workshop && s.sharing == 1 ? [["qr", "رمز الورشة", QrCode]] : []),
        ...(workshop ? [["account", "الحساب", UserRound]] : []),
        ...(can("field") ? [["people", "الحسابات", Users]] : []),
        ["returns", "المرتجعات والاستبدال", PackageOpen],
    ];
    if (can("finance")) nav.splice(1, 0, ["money", "المالية", Wallet]);
    if (u.kind === "pricing") nav.unshift(["desk", "مكتب التسعير", Headset]);
    if (admin) {
        nav.unshift(["desk", "مكتب التسعير", Headset]);
        nav.splice(3, 0, ["settings", "الإعدادات", Settings]);
    }
    if (limited)
        nav.splice(0, nav.length, ["orders", "طلبات التسعير", ClipboardList]);
    const has = (o) => o.items.some((i) => i.quotes.length);
    const filters = {
        orders: (o) => !workshop || o.isOwner,
        referrals: (o) => workshop && !o.isOwner,
        offers: (o) => has(o) && (!workshop || o.isOwner),
        sales: (o) => o.items.some((i) => i.chosen),
        returns: (o) =>
            o.items.some(
                (i) =>
                    i.tickets.some((q) =>
                        ["return", "exchange"].includes(q.type),
                    ) || i.chosen,
            ),
        late: (o) =>
            o.status === "search" &&
            Date.now() - Date.parse(o.created_at.replace(" ", "T") + "+03:00") >
                s.sla * 60000,
        issues: (o) =>
            o.items.some((i) => i.tickets.some((q) => q.status === "open")),
        desk: () => true,
    };
    const list = orders.filter(filters[page] || (() => true));
    const title =
        nav.find((n) => n[0] === page)?.[1] ||
        {
            money: "كشف الحساب",
            account: "حسابي",
            reports: "المؤشرات والتقارير",
            notices: "الإشعارات",
            roles: "الموظفون والصلاحيات",
            audit: "سجل التدقيق",
            catalog: "السيارات والقطع",
            late: "طلبات متأخرة بلا عرض",
            issues: "البلاغات المفتوحة",
        }[page] ||
        "";
    const create = (buyer || can("operate")) && !limited;
    const goto = (k) => {
        open(false);
        go(k);
    };
    function view() {
        if (
            !limited &&
            (page === "desk" || (page === "dashboard" && u.kind === "pricing"))
        )
            return <Desk />;
        if (filters[page])
            return (
                <div className="stack">
                    {!id && (
                        <div className="between">
                            <h2>{t(title)}</h2>
                            {create && page === "orders" && (
                                <button onClick={() => go("new")}>
                                    <Plus />
                                    {t("طلب جديد")}
                                </button>
                            )}
                        </div>
                    )}
                    {page === "returns" && <Cases />}
                    {page === "referrals" && (
                        <p className="notice">
                            {t(
                                "طلبات العملاء عبر رمز ورشتك للمتابعة فقط. يختار العميل العرض ويدفع ويؤكد الاستلام.",
                            )}
                        </p>
                    )}
                    <appContext.Provider
                        value={{ ...app, orders: id ? orders : list }}
                    >
                        <Orders id={id} />
                    </appContext.Provider>
                </div>
            );
        if (limited) return <Orders id={undefined} />;
        if (page === "money")
            return (
                <div className="stack">
                    {can("finance") ? (
                        <Finance />
                    ) : (
                        <h2>{t("محفظتي المالية")}</h2>
                    )}
                    <WalletSummary />
                    <Money />
                </div>
            );
        if (page === "notices") return <Activity />;
        if (page === "account") return <Account />;
        if (page === "people" && can("field")) return <People />;
        if (
            page === "reports" &&
            (can("operate") || can("finance") || can("price"))
        )
            return <Reports />;
        if (admin) {
            if (page === "settings") return <Center />;
            if (page === "roles") return <Roles />;
            if (page === "catalog") return <Catalog />;
            if (page === "audit") return <Activity audit />;
        }
        return <Home />;
    }
    return (
        <div
            className={"portal portal-" + u.kind + (vendor ? " supplier" : "")}
        >
            <div className="mast">
                <header>
                    <button
                        className="brand-btn"
                        onClick={() => goto("dashboard")}
                    >
                        <Logo />
                    </button>
                    <div className="identity">
                        {!limited && (
                            <button
                                className="bell"
                                aria-label={t("الإشعارات")}
                                onClick={() => goto("notices")}
                            >
                                <Bell />
                                {!!notices.length && <i />}
                            </button>
                        )}
                        <button className="person" onClick={() => open(!drop)}>
                            <Icon />
                            <span>
                                {u.name}
                                <small>{kinds[u.kind]}</small>
                            </span>
                            <ChevronDown />
                        </button>
                        {drop && (
                            <div className="popover">
                                {!limited && (
                                    <>
                                        <button onClick={() => goto("account")}>
                                            {t("حسابي")}
                                        </button>
                                        <button onClick={() => goto("money")}>
                                            {t("كشف الحساب")}
                                        </button>
                                        {(can("finance") ||
                                            can("price") ||
                                            can("operate")) && (
                                            <button
                                                onClick={() => goto("reports")}
                                            >
                                                {t("المؤشرات والتقارير")}
                                            </button>
                                        )}
                                        {admin && (
                                            <a href="/admin">
                                                {t("لوحة الإدارة")}
                                            </a>
                                        )}
                                    </>
                                )}
                                <button onClick={() => logout()}>
                                    {t("خروج من الدور")}
                                </button>
                            </div>
                        )}
                    </div>
                    <Language />
                </header>
                <nav>
                    {nav.map(([k, l, I]) => (
                        <button
                            key={k}
                            data-nav={k}
                            className={
                                (u.kind === "pricing" && page === "dashboard"
                                    ? "desk"
                                    : page) === k
                                    ? "current"
                                    : ""
                            }
                            onClick={() => goto(k)}
                        >
                            <I />
                            {t(l)}
                        </button>
                    ))}
                </nav>
            </div>
            <main className="stack">
                {s.sound == 1 && !limited && <Alerts />}
                {u.kind === "pricing" ? (
                    <>
                        <div className="notice">
                            {t(
                                "مساحة التسعير للمالك · العروض المنشورة تظهر على الطلبات الفعلية.",
                            )}
                        </div>
                        <button className="soft" onClick={() => logout()}>
                            {t("جميع الأدوار")}
                        </button>
                    </>
                ) : (
                    <div className="between rolebar">
                        <b>
                            {t("واجهة")} {admin ? t("الإدارة") : kinds[u.kind]}
                        </b>
                        <div className="row wrap">
                            <button
                                className="back"
                                onClick={() => logout("/?apply=shop")}
                            >
                                {t("طلب انضمام")}
                            </button>
                            <button
                                className="soft"
                                onClick={() => switchRole(true)}
                            >
                                {t("تبديل الدور")}
                                <ChevronDown />
                            </button>
                            <button className="back" onClick={() => logout()}>
                                {t("جميع الأدوار")}
                            </button>
                            <button
                                className="exit"
                                onClick={() => logout("/?account=1")}
                            >
                                {t("خروج من الدور")}
                            </button>
                        </div>
                    </div>
                )}
                <div key={route}>{view()}</div>
                {switching && (
                    <Modal
                        title={t("تبديل الدور")}
                        close={() => switchRole(false)}
                    >
                        <div className="role-grid">
                            {Object.entries(kinds).map(([k, l]) => {
                                const I = icons[k];
                                return (
                                    <button
                                        key={k}
                                        onClick={() => logout("/?demo=" + k)}
                                    >
                                        <I />
                                        {l}
                                    </button>
                                );
                            })}
                        </div>
                    </Modal>
                )}
                {page === "new" && create && (
                    <Modal
                        title={t("طلب تسعير جديد")}
                        close={() => go("orders")}
                    >
                        <NewOrder />
                    </Modal>
                )}
                {page === "qr" && workshop && s.sharing == 1 && (
                    <Modal
                        title={t("رمز الورشة")}
                        close={() => go("dashboard")}
                    >
                        <Account qrOnly />
                    </Modal>
                )}
                <footer>
                    {s.name} · {t("جميع عمليات الدفع محاكاة")}
                </footer>
            </main>
        </div>
    );
}
import { AppContext as appContext } from "../ui";
