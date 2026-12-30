import { t, Language } from "./locale";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
    QueryClient,
    QueryClientProvider,
    useQuery,
} from "@tanstack/react-query";
import {
    LayoutGrid,
    ClipboardList,
    PlusCircle,
    Bell,
    Wallet,
    Settings as Gear,
    Users,
    Database,
    History,
    LockKeyhole,
    ChartNoAxesCombined,
    LogOut,
    UserRound,
    Menu,
    X,
    ArrowLeft,
    ShieldCheck,
    Plus,
    CarFront,
} from "lucide-react";
import {
    api,
    AppContext,
    useApp,
    kinds,
    Logo,
    Metrics,
    Empty,
    money,
    sum,
    labels,
} from "./ui";
import { Welcome } from "./Welcome";
import { NewOrder, Orders, OrderList } from "./Orders";
import {
    Reports,
    People,
    Catalog,
    Account,
    Money,
    Settings,
    Roles,
} from "./Admin";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "../css/app.css";
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/500.css";
import "@fontsource/tajawal/700.css";
import "@fontsource/tajawal/800.css";
import "../css/portal.css";
import { Shell } from "./features/Shell";
const client = new QueryClient();
function App() {
    const { data, error, refetch } = useQuery({
        queryKey: ["state"],
        queryFn: () => api("state"),
        retry: 1,
        refetchInterval: 12000,
    });
    const [message, show] = useState(""),
        [route, set] = useState(location.hash.slice(1) || "dashboard");
    useEffect(() => {
        window.onhashchange = () => {
            set(location.hash.slice(1) || "dashboard");
            window.scrollTo(0, 0);
        };
    }, []);
    useEffect(() => {
        const t = setTimeout(() => show(""), 4000);
        return () => clearTimeout(t);
    }, [message]);
    useEffect(() => {
        if (data?.settings?.name) document.title = data.settings.name;
    }, [data?.settings?.name]);
    if (error)
        return (
            <div className="empty">
                {error.message}
                <button
                    onClick={() =>
                        api("logout", {}).finally(() => location.replace("/"))
                    }
                >
                    {t("العودة للدخول")}
                </button>
            </div>
        );
    if (!data) return <div className="empty">{t("جارٍ تحميل المنصة…")}</div>;
    const user = data.user,
        can = (p) => user?.permissions.includes(p),
        vendor = [
            "shop",
            "warehouse",
            "individual",
            "salvage",
            "wholesale",
        ].includes(user?.kind);
    async function run(a, d = {}) {
        try {
            const r = await api(
                ["join", "import"].includes(a) ? a : "actions/" + a,
                d,
            );
            await refetch();
            show(t("تمت العملية بنجاح"));
            return r;
        } catch (e) {
            show(e.message);
            return null;
        }
    }
    const go = (v) => (location.hash = v);
    return (
        <AppContext.Provider
            value={{ ...data, run, notify: show, can, vendor, go, route }}
        >
            <div
                style={
                    {
                        "--green": data.settings.color,
                        fontFamily: data.settings.font + ", Arial, sans-serif",
                    } as any
                }
            >
                {user ? <Shell /> : <Welcome />}
                {message && (
                    <div role="status" className="toast">
                        {message}
                    </div>
                )}
            </div>
        </AppContext.Provider>
    );
}
createRoot(document.getElementById("root")).render(
    <QueryClientProvider client={client}>
        <App />
    </QueryClientProvider>,
);
