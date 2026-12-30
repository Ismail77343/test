import fs from "node:fs";
const { report, errors } = JSON.parse(
    fs.readFileSync("docs/screens/checks.json", "utf8"),
);
const screens = {
    "roles-dashboard": [
        "اختيار الدور",
        "roles",
        "الدخول التجريبي وطلبات الانضمام. الأدوار الإضافية في قسم مستقل.",
    ],
    "workshop-dashboard": [
        "الورشة",
        "workshop",
        "التنقّل والرصيد والطلبات والبانر. الأرقام في النسخة المحلية تُقرأ من قاعدة البيانات.",
    ],
    "customer-dashboard": [
        "العميل",
        "customer",
        "التنقل والبانر والطلبات المباشرة والإحالات.",
    ],
    "shop-dashboard": [
        "محل قطع الغيار",
        "shop",
        "طلبات التسعير والعروض والمبيعات حسب المورد.",
    ],
    "warehouse-dashboard": [
        "المستودع",
        "warehouse",
        "نفس مكونات بوابة المورد مع عزل العروض حسب الحساب.",
    ],
    "individual-dashboard": [
        "المورد الفرد",
        "individual",
        "تفاصيل العرض والضمان والأسعار خاصة بالمورّد.",
    ],
    "shop2-dashboard": [
        "محل المسار",
        "shop2",
        "الحساب الثاني مستقل، وعدد الدعوات يتبع التوجيه المحلي.",
    ],
    "admin-dashboard": [
        "الإدارة",
        "admin",
        "التنبيهات والبلاغات والطلبات المتأخرة. تظل لوحة Filament متاحة من قائمة الحساب.",
    ],
    "pricing-dashboard": [
        "مكتب التسعير",
        "pricing",
        "قوائم الطلبات والفلاتر حسب وصول العروض واعتمادها.",
    ],
    "admin-money": [
        "الإدارة المالية",
        "finance",
        "مؤشرات المعاملات المكتملة والتصدير وكشف الحساب.",
    ],
    "admin-settings": [
        "مركز التحكم",
        "settings",
        "محاكي الرسوم، وحفظ سبب التعديل. أضيفت تبويبات الهوية والبانرات والكتالوج.",
    ],
};
const roles = {
    admin: "الإدارة",
    pricing: "التسعير",
    shop: "المورد",
    customer: "العميل",
    workshop: "الورشة",
    finance: "المالية",
    wholesale: "الجملة",
    field: "تطوير الأعمال",
    operations: "العمليات",
    salvage: "التشليح",
};
const tabs = {
    dashboard: "الرئيسية",
    new: "طلب جديد",
    orders: "الطلبات",
    sales: "المشتريات والمبيعات",
    qr: "رمز المشاركة",
    account: "الحساب",
    referrals: "طلبات عملائي",
    money: "المالية",
    offers: "العروض",
    returns: "المرتجعات",
    roles: "الصلاحيات",
    people: "الحسابات",
    reports: "التقارير",
    audit: "التدقيق",
    catalog: "الكتالوج",
    "settings-identity": "الهوية",
    "settings-banners": "البانرات",
    "settings-branches": "الفروع",
    "settings-qr": "ملصقات المشاركة",
    desk: "مكتب التسعير",
};
for (const [key] of report) {
    const id = key.replace(/-\d+$/, "");
    if (!screens[id]) {
        const role = id.split("-")[0],
            tab = id.slice(role.length + 1);
        screens[id] = [
            (roles[role] || role) + " · " + (tabs[tab] || tab),
            null,
            "فحص محلي للعرض. لا توجد لقطة مصدر مقابلة في هذا التقرير.",
        ];
    }
}
const rows = Object.entries(screens).map(([id, [label, ref, description]]) => ({
    id,
    label,
    ref,
    description,
    checks: report
        .filter(
            ([key]) =>
                key.startsWith(id + "-") &&
                /^\d+$/.test(key.slice(id.length + 1)),
        )
        .map(([key, r]) => [
            key.split("-").pop(),
            r.visible && !r.badImages && r.overflow <= 1,
        ]),
}));
const output = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>لاتدوّر | مقارنة الواجهات</title>
<style>body{margin:0 auto;max-width:1550px;background:#f6f7f9;color:#1b2331;font:16px/1.8 Tahoma,Arial;padding:24px}header,.card,figure{border-radius:17px;background:white;border:1px solid #e4e6eb;padding:20px;margin:0}h1,h2{margin:0}h1{font-size:26px}b{color:#a94008}.line{display:flex;align-items:center;gap:12px;flex-wrap:wrap}select,button{background:white;border:1px solid #c8ccd3;padding:12px;border-radius:11px;font:inherit;max-width:100%;cursor:pointer}.pair{display:flex;gap:15px;justify-content:center;margin:18px 0;align-items:start}figure{flex:1;text-align:center}img{display:block;margin:12px auto 0;width:100%;border-radius:8px}.mobile img{max-width:390px}.tag{background:#e2f7ed;color:#095640;padding:2px 10px;border-radius:8px}a{color:#ab400a}.card{margin-top:16px}p{margin:7px 0;color:#515968}summary{cursor:pointer}@media(max-width:700px){.pair{display:grid}body{padding:10px}figure{padding:10px}}</style>
<header><b>لاتدوّر · فحص الواجهات</b><h1>مقارنة النسخة المحلية بالموقع المرجعي</h1>
<p>${rows.length} شاشة وحالة عرض، ${report.length} فحصًا عبر خمسة مقاسات. سجّل الاختبار ${errors.length} أخطاء. المجموعة تشمل ${rows.filter((x) => x.ref).length} مقارنة مباشرة مع صور المصدر.</p>
<p>يفحص الاختبار وجود الواجهة وعرض الصفحة والصور وأخطاء المتصفح والشبكة. الصور للمراجعة البصرية ولا تعبّر عن نسبة تطابق آلية. تختلف الأرصدة والطلبات بسبب استقلال قاعدة البيانات.</p>
<div class="line"><select aria-label="الشاشة" id="screen"></select><select aria-label="المقاس" id="size"><option>390</option><option>1366</option></select><button id="next">الشاشة التالية</button><a href="https://latdawwar-engineer-view.floralfairy16.chatgpt.site/?demo=workshop">المصدر</a><a href="http://127.0.0.1:8096/">التجربة المحلية</a></div></header>
<section class="card"><h2 id="name"></h2><p id="desc"></p><div class="line" id="checks"></div></section><div class="pair" id="pair"></div>
<details class="card"><summary>حدود المقارنة واختبارات الربط</summary><p>جرى التحقق في جلسات مدير وورشة وعميل منفصلة من اسم المنصة واللون وتفعيل الخدمات ورسوم التسعير والبانر وإضافة فرع. تغطي اختبارات الخادم عزل بيانات المورد، موافقة رقم الهيكل، الحسابات التاريخية، الصرف والاستبدال. فحص عرض المقاسات لا يثبت أن كل عنصر تفاعلي تم اختباره يدويًا.</p><p>المصدر هو مرجع التصميم. التطبيقات المحلية تستخدم دفعًا ورسائل وخرائط تجريبية، وتحتفظ بتبويبات إضافية. نموذج الطلب المحلي يحافظ على تعدد القطع والشراء نيابة عن العميل.</p></details>
<script>const rows=${JSON.stringify(rows)},by=id=>document.getElementById(id),select=by('screen');rows.forEach((r,i)=>select.add(new Option(r.label,i)));select.value='1';function draw(){const r=rows[select.value],w=by('size').value;by('name').textContent=r.label;by('desc').textContent=r.description;by('checks').innerHTML=r.checks.map(([x,ok])=>'<span class="tag">'+x+' px '+(ok?'✓':'تحقق')+'</span>').join('');by('pair').className='pair '+(w==='390'?'mobile':'');function fig(label,path){const url=path+'-'+w+'.jpg';return '<figure>'+label+'<a target="_blank" href="'+url+'"><img alt="'+label+'" src="'+url+'"></a></figure>'}by('pair').innerHTML=(r.ref?fig('الموقع المرجعي','reference/'+r.ref):'')+fig('النسخة المحلية','screens/'+r.id)}select.onchange=by('size').onchange=draw;by('next').onclick=()=>{select.selectedIndex=(select.selectedIndex+1)%rows.length;draw()};draw()</script></html>`;
fs.writeFileSync("docs/comparison.html", output);
console.log(rows.length, report.length, errors.length);
