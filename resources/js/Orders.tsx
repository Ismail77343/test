import { t, Language } from "./locale";
import React, { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
    Plus,
    Trash2,
    CarFront,
    ChevronRight,
    MapPin,
    Clock,
    ShieldCheck,
    ArrowLeft,
} from "lucide-react";
import {
    useApp,
    Fields,
    Form,
    Select,
    Upload,
    Badge,
    money,
    Empty,
    LinkRow,
    labels,
    api,
} from "./ui";
const schema = z
    .object({
        make: z.string().min(1),
        model: z.string().min(1),
        year: z.string().length(4),
        items: z
            .array(
                z.object({
                    name: z.string().min(1),
                    qty: z.string().min(1),
                    quality: z.string(),
                    oem: z.string().optional(),
                    photo: z.string().optional(),
                    position: z.string().optional(),
                }),
            )
            .min(1),
    })
    .passthrough();
const blank = { name: "", qty: "1", quality: t("أصلي أو بديل"), oem: "" };
export function NewOrder() {
    const [intent, setIntent] = useState("purchase");
    const [areas, loadAreas] = useState([]);
    const { catalog, user, go, run, settings, notify } = useApp();
    const {
        control,
        register,
        watch,
        setValue,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<any>({
        resolver: zodResolver(schema) as any,
        defaultValues: { items: [blank] },
    });
    const { fields, append, remove } = useFieldArray({
        control,
        name: "items",
    });
    const list = (t) => catalog.filter((c) => c.active && c.type === t);
    const make = watch("make"),
        car = list("vehicle").find((x) => x.name === make);
    return (
        <form
            className="stack narrow"
            onSubmit={handleSubmit(
                async (d) => {
                    const r = await run("create", {
                        ...d,
                        phone: intent === "inquiry" ? undefined : d.phone,
                        intent,
                        due: settings.inquiry * 100,
                    });
                    if (r) go("orders/" + r.id);
                },
                () => notify(t("أكمل بيانات السيارة والقطع")),
            )}
        >
            {["workshop", "customer"].includes(user.kind) && (
                <>
                    <div className="tabs">
                        {["inquiry", "purchase"].map((k) => (
                            <button
                                key={k}
                                type="button"
                                disabled={
                                    k === "inquiry" && settings.payments != 1
                                }
                                className={intent === k ? "on" : ""}
                                onClick={() => setIntent(k)}
                            >
                                {k === "inquiry" ? t("سعّر لي") : t("طلب شراء")}
                            </button>
                        ))}
                    </div>
                    <p className="notice">
                        {intent === "inquiry" &&
                            money(settings.inquiry * 100) +
                                " " +
                                t("للتسعير تُخصم عند الشراء") +
                                " · "}
                        {t("رسوم خدمة العميل")} {settings.fee}% +{" "}
                        {money(settings.fixed * 100)} · {t("محاكاة فقط")}
                    </p>
                </>
            )}
            <article className="stack">
                <h3>
                    <CarFront />
                    {t(" بيانات السيارة")}
                </h3>
                <div className="fields">
                    <label>
                        {t("الشركة المصنعة")}
                        <input {...register("make")} list="makes" required />
                    </label>
                    <datalist id="makes">
                        {list("vehicle").map((x) => (
                            <option key={x.id}>{x.name}</option>
                        ))}
                    </datalist>
                    <label>
                        {t("الطراز")}
                        <input {...register("model")} list="models" required />
                    </label>
                    <datalist id="models">
                        {car?.details.split(/[،,]/).map((x) => (
                            <option key={x}>{x.trim()}</option>
                        ))}
                    </datalist>
                    <label>
                        {t("سنة الصنع")}
                        <input
                            type="number"
                            min={1950}
                            max={new Date().getFullYear() + 1}
                            {...register("year")}
                            required
                        />
                    </label>
                    <label>
                        {t("الفئة (اختياري)")}
                        <input
                            {...register("trim")}
                            placeholder="GLX"
                            list="trims"
                        />
                        <datalist id="trims">
                            {list("trim").map((x) => (
                                <option key={x.id}>{x.name}</option>
                            ))}
                        </datalist>
                    </label>
                    <details className="wide">
                        <summary>{t("تفاصيل السيارة للمطابقة")}</summary>
                        <label>
                            {t("رقم الهيكل VIN")}
                            <input
                                placeholder="DEMO0000000000001"
                                maxLength={17}
                                {...register("vin")}
                            />
                            <button
                                className="soft"
                                type="button"
                                onClick={async () => {
                                    try {
                                        const data = await api(
                                            "vehicle/" +
                                                encodeURIComponent(
                                                    watch("vin") ||
                                                        "DEMO0000000000001",
                                                ),
                                        );
                                        for (const k in data)
                                            setValue(k, data[k]);
                                        if (!watch("vin"))
                                            setValue(
                                                "vin",
                                                "DEMO0000000000001",
                                            );
                                    } catch (e) {
                                        notify(e.message);
                                    }
                                }}
                            >
                                {t("تعبئة تجريبية من رقم الهيكل")}
                            </button>
                        </label>
                        <label>
                            {t("تفاصيل المحرك")}
                            <input
                                {...register("engine")}
                                placeholder="2.5 / A25A"
                            />
                        </label>
                    </details>
                    {user.kind !== "customer" && intent !== "inquiry" && (
                        <label>
                            {user.kind === "workshop"
                                ? t("اترك الجوال فارغًا للشراء للورشة")
                                : t("جوال العميل المسجل")}
                            <input
                                {...register("phone")}
                                placeholder="0500000001"
                                required={user.kind !== "workshop"}
                            />
                        </label>
                    )}
                    {settings.sharing == 1 && user.kind !== "workshop" && (
                        <label>
                            {t("رمز الورشة (اختياري)")}
                            <input
                                {...register("code")}
                                defaultValue={
                                    new URLSearchParams(location.search).get(
                                        "ref",
                                    ) || ""
                                }
                            />
                        </label>
                    )}
                </div>
            </article>
            <article className="stack">
                <div className="between">
                    <h3>{t("القطع المطلوبة")}</h3>
                    <button
                        type="button"
                        className="soft"
                        onClick={() => append(blank)}
                    >
                        <Plus />
                        {t(" إضافة قطعة")}
                    </button>
                </div>
                <datalist id="parts">
                    {list("part").map((x) => (
                        <option key={x.id}>{x.name}</option>
                    ))}
                </datalist>
                {fields.map((f, i) => (
                    <div key={f.id} className="box stack">
                        <div className="between">
                            <b>
                                {t("القطعة ")}
                                {i + 1}
                            </b>
                            {i > 0 && (
                                <button
                                    type="button"
                                    className="danger"
                                    onClick={() => remove(i)}
                                >
                                    <Trash2 />
                                </button>
                            )}
                        </div>
                        <div className="fields">
                            <label>
                                {t("اسم القطعة")}
                                <input
                                    required
                                    list="parts"
                                    {...register("items." + i + ".name", {
                                        onChange: (e) => {
                                            const p = list("part").find(
                                                (x) =>
                                                    x.name === e.target.value,
                                            );
                                            if (p)
                                                setValue(
                                                    "items." + i + ".oem",
                                                    p.details,
                                                );
                                        },
                                    })}
                                />
                            </label>
                            <label>
                                {t("الموضع (اختياري)")}
                                <select
                                    {...register("items." + i + ".position")}
                                >
                                    <option value="">{t("غير محدد")}</option>
                                    {(list("position").length
                                        ? list("position").map((p) => p.name)
                                        : [
                                              "يمين",
                                              "يسار",
                                              "أمام",
                                              "خلف",
                                              "أمام يمين",
                                              "أمام يسار",
                                              "خلف يمين",
                                              "خلف يسار",
                                              "علوي",
                                              "سفلي",
                                              "داخلي",
                                              "خارجي",
                                          ]
                                    ).map((x) => (
                                        <option key={x} value={x}>
                                            {t(x)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                {t("رقم OEM")}
                                <input {...register("items." + i + ".oem")} />
                            </label>
                            <label>
                                {t("الكمية")}
                                <input
                                    required
                                    type="number"
                                    min={1}
                                    max={100}
                                    {...register("items." + i + ".qty")}
                                />
                            </label>
                            <label>
                                {t("النوع")}
                                <select
                                    {...register("items." + i + ".quality")}
                                >
                                    {[
                                        t("أصلي أو بديل"),
                                        t("أصلي"),
                                        t("بديل"),
                                        t("مستعمل"),
                                    ].map((q) => (
                                        <option key={q}>{q}</option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        <Upload
                            onChange={(v) =>
                                setValue("items." + i + ".photo", v)
                            }
                        />
                    </div>
                ))}
            </article>
            <article className="stack">
                <h3>
                    <MapPin />
                    {t(" الموقع")}
                </h3>
                <label>
                    {t("المدينة")}
                    <input
                        {...register("city")}
                        defaultValue={user.city}
                        list="cities"
                        required
                    />
                </label>
                <datalist id="cities">
                    {list("city").map((x) => (
                        <option key={x.id}>{x.name}</option>
                    ))}
                </datalist>
                <label>
                    {t("عنوان التوصيل")}
                    <button
                        className="soft"
                        type="button"
                        onClick={async () =>
                            loadAreas(
                                await api(
                                    "areas?city=" +
                                        encodeURIComponent(watch("city")),
                                ),
                            )
                        }
                    >
                        {t("اختيار موقع تجريبي")}
                    </button>
                    <div className="row wrap">
                        {areas.map((area) => (
                            <button
                                className="soft"
                                type="button"
                                key={area}
                                onClick={() => setValue("address", area)}
                            >
                                {area}
                            </button>
                        ))}
                    </div>
                    <input
                        {...register("address")}
                        defaultValue={user.profile?.address}
                    />
                </label>
                <label>
                    {t("ملاحظات")}
                    <input {...register("note")} />
                </label>
                <details>
                    <summary>{t("الشروط والأحكام")}</summary>
                    {settings.terms}
                </details>
                <label className="check">
                    <input type="checkbox" required {...register("terms")} />
                    {t(" أوافق على الشروط والأحكام")}
                </label>
            </article>
            <label className="check">
                <input type="checkbox" {...register("share_vin")} />
                {t(
                    "السماح للموردين الموجه إليهم الطلب برؤية رقم الهيكل للتحقق",
                )}
            </label>
            <small>
                {t("زمن الرد المستهدف")} {settings.sla} {t("دقيقة")}
            </small>
            <button
                disabled={
                    isSubmitting ||
                    (intent === "inquiry" && settings.payments != 1)
                }
            >
                {t("إرسال الطلب ")}
                {intent === "inquiry" && money(settings.inquiry * 100)}
                <ArrowLeft />
            </button>
        </form>
    );
}
export function OrderList({ orders }) {
    const { go } = useApp();
    return (
        <div className="stack">
            {!orders.length && <Empty />}
            {orders.map((o) => (
                <LinkRow key={o.id} onClick={() => go("orders/" + o.id)}>
                    <span className="icon">
                        <CarFront />
                    </span>
                    <div className="grow">
                        <strong>
                            {o.items[0]?.name}{" "}
                            {o.items.length > 1
                                ? " +" + (o.items.length - 1)
                                : ""}
                        </strong>
                        <small>
                            {o.make} {o.model} {o.year}
                        </small>
                        <small>
                            #{o.id} · {o.city} · {o.items.length}
                            {t(" قطع · ")}
                            {o.created_at.slice(0, 10)}
                        </small>
                    </div>
                    <span className="quote-count">
                        {o.items.flatMap((i) => i.quotes).length || "—"}
                    </span>
                    <Badge status={o.status} />
                </LinkRow>
            ))}
        </div>
    );
}
export function Orders({ id }) {
    const { orders, go } = useApp();
    const [search, set] = useState(""),
        [filter, status] = useState("");
    if (id) {
        const order = orders.find((x) => x.id == id);
        return order ? <Detail key={id} o={order} /> : <Empty />;
    }
    return (
        <div className="stack">
            <div className="row">
                <input
                    placeholder={t("بحث برقم الطلب أو السيارة أو القطعة")}
                    onChange={(e) => set(e.target.value)}
                />
                <Select
                    options={{
                        "": t("كل الحالات"),
                        ...Object.fromEntries(
                            [
                                ...new Set<string>(orders.map((o) => o.status)),
                            ].map((x) => [x, labels[x]]),
                        ),
                    }}
                    change={status}
                />
            </div>
            <OrderList
                orders={orders.filter(
                    (o) =>
                        (!filter || o.status === filter) &&
                        [
                            o.id,
                            o.make,
                            o.model,
                            o.city,
                            o.client,
                            ...o.items.map((i) => i.name),
                        ]
                            .join(" ")
                            .includes(search),
                )}
            />
        </div>
    );
}
function Detail({ o }) {
    const { limited, go, run, user, can, vendor, people, settings } = useApp();
    const customer = o.isOwner,
        pending = ["search", "offers"].includes(o.status);
    const [choices, choose] = useState<any>({}),
        [sort, orderBy] = useState("price");
    const send = (a, d = {}) => run(a, { order: o.id, ...d });
    return (
        <div className="stack narrow">
            <button className="back" onClick={() => go("orders")}>
                <ChevronRight />
                {t(" كل الطلبات")}
            </button>
            <article className="stack">
                <div className="between">
                    <h2>
                        {o.make} {o.model} {o.year}
                    </h2>
                    <Badge status={o.status} />
                </div>
                <p>
                    {t("طلب #")}
                    {o.id} · {o.created_at} · {o.city} {o.address} · {o.trim}{" "}
                    {o.engine} {o.vin}
                </p>
                <p>
                    {o.client} {o.workshopName} {o.note} {labels[o.method]}
                </p>
                {pending && !vendor && (
                    <p>
                        {t("وُجّه الطلب إلى ")}
                        {o.invited}
                        {t(" موردين")}
                    </p>
                )}
                {can("operate") && pending && (
                    <>
                        <div className="row">
                            <button
                                className="soft"
                                onClick={() => send("assign")}
                            >
                                {o.employee
                                    ? t("مسند إلى ") +
                                      people.find((p) => p.id === o.employee)
                                          ?.name
                                    : t("إسناد إليّ")}
                            </button>
                            <button onClick={() => send("route")}>
                                {t("توسيع البحث")}
                            </button>
                        </div>
                        <Form
                            submit={(d) => send("route", d)}
                            button={t("توجيه يدوي")}
                        >
                            <Select
                                name="supplier"
                                options={Object.fromEntries(
                                    people
                                        .filter(
                                            (p) =>
                                                [
                                                    "shop",
                                                    "warehouse",
                                                    "individual",
                                                    "salvage",
                                                    "wholesale",
                                                ].includes(p.kind) &&
                                                p.status === "active",
                                        )
                                        .map((p) => [p.id, p.name]),
                                )}
                            />
                        </Form>
                    </>
                )}
                {pending && o.links && (
                    <details>
                        <summary>{t("روابط التسعير المؤقتة")}</summary>
                        {Object.entries(o.links).map(([id, url]: any) => (
                            <button
                                key={id}
                                className="soft"
                                onClick={() =>
                                    navigator.clipboard.writeText(url)
                                }
                            >
                                {t("نسخ الرابط")} ·{" "}
                                {people.find((p) => p.id == id)?.name}
                            </button>
                        ))}
                    </details>
                )}
                {pending && customer && (
                    <Select
                        label={t("ترتيب العروض حسب")}
                        change={orderBy}
                        options={{
                            price: t("السعر"),
                            distance: t("المسافة"),
                            minutes: t("سرعة التجهيز"),
                            warranty: t("مدة الضمان"),
                        }}
                    />
                )}
            </article>
            {o.items.map((i) => {
                const act = (a, d = {}) => send(a, { item: i.id, ...d }),
                    available = i.status === "search",
                    won = vendor && !limited && i.chosen;
                const quotes = i.quotes
                    .filter((q) => !customer || !i.chosen || q.id === i.chosen)
                    .sort(
                        (a, b) =>
                            (a[sort] - b[sort]) *
                            (sort === "warranty" ? -1 : 1),
                    );
                return (
                    <article key={i.id} className="stack">
                        <div className="between">
                            <h3>
                                {i.name} × {i.qty}
                            </h3>
                            <Badge status={i.status} />
                        </div>
                        <small>
                            {i.position} {i.oem} · {i.quality}
                        </small>
                        {i.photo && (
                            <a href={"/media/" + i.photo} target="_blank">
                                <img
                                    className="thumb"
                                    src={"/media/" + i.photo}
                                />
                            </a>
                        )}
                        {available && !quotes.length && (
                            <p>{t("بانتظار عروض الأسعار")}</p>
                        )}
                        {quotes.map((q) => (
                            <div
                                key={q.id}
                                className={
                                    "box stack " +
                                    (choices[i.id] === q.id || q.id === i.chosen
                                        ? "selected"
                                        : "")
                                }
                            >
                                <div className="between">
                                    <b>
                                        {q.brand} · {q.quality}
                                    </b>
                                    <strong>
                                        {money(vendor ? q.cost : q.price)}
                                    </strong>
                                </div>
                                <p>
                                    {q.name} {q.address} · {q.distance}
                                    {t(" كم · متاح ")}
                                    {q.stock}
                                </p>
                                <div className="row">
                                    <small>
                                        <Clock />
                                        {q.minutes}
                                        {t(" دقيقة")}
                                    </small>
                                    <small>
                                        <ShieldCheck />
                                        {q.warranty}
                                        {t(" يوم ضمان")}
                                    </small>
                                </div>
                                {q.photo && (
                                    <img
                                        className="thumb"
                                        src={"/media/" + q.photo}
                                    />
                                )}
                                {available && (
                                    <small>
                                        {q.valid
                                            ? (q.approved
                                                  ? t("معتمد حتى ")
                                                  : t("قيد المراجعة حتى ")) +
                                              q.expires_at
                                            : t("انتهت الصلاحية")}
                                    </small>
                                )}
                                {available && customer && q.valid && (
                                    <label className="check">
                                        <input
                                            type="radio"
                                            name={"choice" + i.id}
                                            checked={choices[i.id] === q.id}
                                            onChange={() =>
                                                choose({
                                                    ...choices,
                                                    [i.id]: q.id,
                                                })
                                            }
                                        />
                                        {t(" اختيار العرض")}
                                    </label>
                                )}
                                {can("price") && available && q.valid && (
                                    <Form
                                        submit={(d) =>
                                            act("approve", {
                                                ...d,
                                                quote: q.id,
                                            })
                                        }
                                        button={
                                            q.approved
                                                ? t("تحديث السعر")
                                                : t("اعتماد العرض")
                                        }
                                    >
                                        <p>
                                            {t("تكلفة الوحدة ")}
                                            {money(q.cost)}
                                            {t(" · الهامش ")}
                                            {money(q.price - q.cost)}
                                        </p>
                                        <Fields
                                            map={{
                                                price: t("سعر البيع بالريال"),
                                            }}
                                            values={{ price: q.price / 100 }}
                                            required
                                        />
                                    </Form>
                                )}
                            </div>
                        ))}
                        {available && (vendor || can("price")) && (
                            <details>
                                <summary>{t("تقديم عرض سعر")}</summary>
                                <Form
                                    submit={(d) => act("quote", d)}
                                    button={t("إرسال العرض")}
                                >
                                    {!vendor && (
                                        <Select
                                            label={t("المورد")}
                                            name="supplier"
                                            options={Object.fromEntries(
                                                people
                                                    .filter((p) =>
                                                        o.suppliers.includes(
                                                            p.id,
                                                        ),
                                                    )
                                                    .map((p) => [p.id, p.name]),
                                            )}
                                        />
                                    )}
                                    <Fields
                                        map={{
                                            brand: t("العلامة"),
                                            cost: t("تكلفة الوحدة بالريال"),
                                            stock: t("الكمية المتاحة"),
                                            minutes: t("التجهيز بالدقائق"),
                                            warranty: t("الضمان بالأيام"),
                                        }}
                                        values={{
                                            stock: i.qty,
                                            minutes: 30,
                                            warranty: 90,
                                        }}
                                        required
                                    />
                                    <Select
                                        name="quality"
                                        label={t("الحالة")}
                                        options={{
                                            أصلي: t("أصلي"),
                                            بديل: t("بديل"),
                                            مستعمل: t("مستعمل"),
                                        }}
                                    />
                                    <Upload />
                                </Form>
                            </details>
                        )}
                        {available && (customer || can("operate")) && (
                            <button
                                className="danger"
                                onClick={() =>
                                    confirm(t("إلغاء هذه القطعة؟")) &&
                                    act("cancel")
                                }
                            >
                                {t("إلغاء القطعة")}
                            </button>
                        )}
                        {i.pin && (
                            <div className="pin">
                                {t("رمز الاستلام ")}
                                <strong>{i.pin}</strong>
                            </div>
                        )}
                        {won && i.status === "paid" && (
                            <button onClick={() => act("ready")}>
                                {t("القطعة جاهزة")}
                            </button>
                        )}
                        {won &&
                            i.status === "ready" &&
                            o.method === "delivery" && (
                                <button onClick={() => act("ship")}>
                                    {t("خرج للتوصيل")}
                                </button>
                            )}
                        {won &&
                            ((i.status === "ready" && o.method === "pickup") ||
                                i.status === "shipping") && (
                                <Form
                                    submit={(d) => act("deliver", d)}
                                    button={t("تأكيد التسليم")}
                                >
                                    <Fields
                                        map={{ pin: t("رمز العميل") }}
                                        required
                                    />
                                </Form>
                            )}
                        {customer && i.status === "delivered" && (
                            <Form
                                submit={(d) => act("rate", d)}
                                button={t("تقييم القطعة")}
                            >
                                <Select
                                    name="rating"
                                    value={i.rating || 5}
                                    options={{
                                        1: "★",
                                        2: "★★",
                                        3: "★★★",
                                        4: "★★★★",
                                        5: "★★★★★",
                                    }}
                                />
                            </Form>
                        )}
                        {(customer || won || can("operate")) && (
                            <details>
                                <summary>
                                    {t("التواصل والبلاغات ")}
                                    {customer && i.chosen
                                        ? t("والاسترجاع")
                                        : ""}
                                </summary>
                                <Form
                                    submit={(d) => act("ticket", d)}
                                    button={t("إرسال")}
                                >
                                    <Select
                                        name="type"
                                        options={{
                                            issue: t("بلاغ"),
                                            message: t("مراسلة"),
                                            ...(customer &&
                                            i.chosen &&
                                            i.status !== "refunded"
                                                ? {
                                                      ...(i.status ===
                                                      "delivered"
                                                          ? {
                                                                exchange:
                                                                    t(
                                                                        "استبدال",
                                                                    ),
                                                            }
                                                          : {}),
                                                      return: t(
                                                          "طلب إلغاء أو استرجاع",
                                                      ),
                                                  }
                                                : {}),
                                            ...(can("operate")
                                                ? { note: t("ملاحظة داخلية") }
                                                : {}),
                                        }}
                                    />
                                    <Fields
                                        map={{ body: t("التفاصيل") }}
                                        required
                                    />
                                </Form>
                            </details>
                        )}
                        {i.tickets.map((ticket) => (
                            <div className="box" key={ticket.id}>
                                <Badge status={ticket.status} />{" "}
                                {labels[ticket.type]} · {ticket.body}{" "}
                                <p>{ticket.response}</p>
                                {ticket.status === "open" &&
                                    (ticket.type === "return"
                                        ? can("finance")
                                        : can("operate")) && (
                                        <Form
                                            submit={(d) =>
                                                act("resolve", {
                                                    ...d,
                                                    ticket: ticket.id,
                                                })
                                            }
                                            button={t("تسجيل القرار")}
                                        >
                                            <Fields
                                                map={{ response: t("الرد") }}
                                            />
                                            <Select
                                                name="approve"
                                                options={{
                                                    1: t("قبول"),
                                                    0: t("رفض"),
                                                }}
                                            />
                                        </Form>
                                    )}
                            </div>
                        ))}
                    </article>
                );
            })}
            {pending && customer && settings.payments != 1 && (
                <p className="notice">{t("الدفع معطل")}</p>
            )}
            {pending && customer && settings.payments == 1 && (
                <Checkout
                    key={settings.delivery + "-" + settings.wallet}
                    o={o}
                    choices={choices}
                />
            )}
            {o.bill && <Bill bill={o.bill} />}
        </div>
    );
}
function Bill({ bill }) {
    return (
        <article className="stack">
            <h3>{t("ملخص الشراء")}</h3>
            {Object.entries({
                parts: t("قيمة القطع"),
                fees: t("رسوم الخدمة"),
                shipping: t("التوصيل"),
                discount: t("الخصم"),
                tax: t("الضريبة"),
                total: t("الإجمالي"),
                wallet: t("من الرصيد"),
                due: t("المطلوب الآن"),
            }).map(
                ([k, l]) =>
                    bill[k] != null && (
                        <div className="between" key={k}>
                            {l}
                            <b>{money(bill[k])}</b>
                        </div>
                    ),
            )}
        </article>
    );
}
function Checkout({ o, choices }) {
    const { entries, run, settings, notify } = useApp();
    const [data, set] = useState<any>({ method: "pickup" }),
        [invoice, show] = useState<any>(),
        [busy, lock] = useState(false);
    const key = JSON.stringify({
        data,
        choices,
        delivery: settings.delivery,
        wallet: settings.wallet,
        lines: o.items.map((i) => [
            i.status,
            i.quotes.map((q) => [q.price, q.valid]),
        ]),
    });
    const autoReady =
        o.items.some((i) => i.status === "search") &&
        o.items
            .filter((i) => i.status === "search")
            .every((i) => choices[i.id]);
    const [estimate, estimateTotal] = useState<any>();
    const previewTimer = React.useRef<number>(undefined);
    React.useEffect(() => {
        let active = true;
        if (!autoReady) return;
        const timer = (previewTimer.current = window.setTimeout(async () => {
            try {
                const r = await api("actions/preview", {
                    ...data,
                    order: o.id,
                    choices,
                });
                if (active) estimateTotal({ ...r, key });
            } catch {
                if (active) estimateTotal(null);
            }
        }, 300));
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [key]);
    async function pay(fee = false) {
        lock(true);
        try {
            const r = await run("pay", {
                ...data,
                order: o.id,
                choices,
                reference: crypto.randomUUID(),
                category: fee ? "inquiry" : "purchase",
                due: fee ? settings.inquiry * 100 : invoice.due,
            });
            if (r) notify(labels[r.status]);
        } finally {
            lock(false);
        }
    }
    return (
        <article className="stack">
            <h3>{t("إتمام الشراء")}</h3>
            <Select
                label={t("طريقة الاستلام")}
                change={(method) => set({ ...data, method })}
                options={{
                    pickup: t("استلام من المورد"),
                    ...(settings.delivery == 1
                        ? { delivery: t("توصيل إلى العنوان") }
                        : {}),
                }}
            />
            <label>
                {t("كود الخصم")}
                <input
                    onChange={(e) => set({ ...data, coupon: e.target.value })}
                />
            </label>
            {settings.wallet == 1 && (
                <label className="check">
                    <input
                        type="checkbox"
                        onChange={(e) =>
                            set({ ...data, wallet: e.target.checked })
                        }
                    />
                    {t("استخدام الرصيد التجريبي")}
                </label>
            )}
            <Select
                label={t("محاكاة الدفع")}
                options={{
                    success: t("نجاح"),
                    failed: t("فشل"),
                    pending: t("تعليق"),
                }}
                change={(scenario) => set({ ...data, scenario })}
            />
            {estimate?.key === key && invoice?.key !== key && (
                <div className="between simulation">
                    {t("الإجمالي")}
                    <b>{money(estimate.due)}</b>
                </div>
            )}
            {invoice?.key === key ? (
                <>
                    <Bill bill={invoice} />
                    <button disabled={busy} onClick={() => pay()}>
                        {t("ادفع تجريبيًا ")}
                        {money(invoice.due)}
                    </button>
                </>
            ) : (
                <button
                    onClick={async () => {
                        try {
                            window.clearTimeout(previewTimer.current);
                            show({
                                ...(await api("actions/preview", {
                                    ...data,
                                    order: o.id,
                                    choices,
                                })),
                                key,
                            });
                        } catch (e) {
                            notify(e.message);
                        }
                    }}
                >
                    {t("مراجعة الفاتورة")}
                </button>
            )}
            {!!o.credit && <p>{t("سيُخصم المدفوع للتسعير عند الشراء")}</p>}
        </article>
    );
}
