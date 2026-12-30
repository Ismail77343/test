# البنية وتدفق البيانات

Laravel 12 وFilament 4 وReact وTypeScript. الواجهة تقرأ الحالة عبر TanStack Query. كل عملية حساسة تُفحص في الخادم باستخدام هوية الجلسة والصلاحيات والملكية وحالة السجل.

## مخطط العلاقات

```mermaid
erDiagram
 USERS ||--o{ ORDERS : customer
 USERS o|--o{ ORDERS : workshop
 USERS o|--o{ ORDERS : employee
 ORDERS ||--|{ ITEMS : contains
 ORDERS ||--o{ INVITATIONS : routes
 USERS ||--o{ INVITATIONS : supplier
 ITEMS ||--o{ QUOTES : offers
 ITEMS o|--o| QUOTES : selected
 USERS ||--o{ QUOTES : supplier
 ORDERS ||--o{ PAYMENTS : charges
 ITEMS ||--o{ TICKETS : cases
 USERS ||--o{ TICKETS : author
 USERS ||--o{ ENTRIES : ledger
 ITEMS o|--o{ ENTRIES : source
 USERS ||--o{ NOTICES : receives
 ORDERS o|--o{ NOTICES : concerns
 USERS ||--o{ VISITS : fieldwork
 USERS ||--o{ WITHDRAWALS : payouts
 USERS ||--o{ BRANCHES : locations
 ROLES ||--o| BANNERS : customizes
```

الكتالوج والإعدادات منفصلان عن سجل المشتريات. تحفظ الطلبات معلومات السيارة وقت الإنشاء وتحتفظ الفاتورة بالقواعد وقت الدفع. الأرقام المالية المخزنة بالهللة. تدعم قيود المفاتيح الفريدة عدم تكرار الدعوات ومراجع التحويل والدفع. تعتمد القراءة الحالية على تحميل حالة الحساب دفعة واحدة، ويجب إضافة ترقيم الصفحات عند زيادة البيانات.

## الطبقات

- تحوي Domain قواعد حساب السعر والتقريب والتوجيه وانتقال حالة القطعة وعقود الخدمات. لا تستورد Laravel. يفحص PHPUnit هذا الحد.
- تستدعي Application قواعد المجال وتنسق الصلاحيات والقراءة والكتابة. بعض حالات الاستخدام تستخدم Query Builder وEloquent مباشرة. لا يوجد عزل كامل للتخزين في جميع الوحدات.
- تنفذ Infrastructure عقود الدفع والرصيد والهوية والموقع وVIN والإشعارات. يربط AppServiceProvider التنفيذ المحلي بالعقود.
- تجمع طبقة HTTP الطلبات تحت معاملة قاعدة بيانات، وتقفل سجل الطلب أثناء التغيير. تعرض React صفحات الخدمة وتستدعي Filament مؤشرات الإدارة. تُشفّر أرقام الحسابات البنكية ورموز الاستلام، وتُخزّن الصور في مساحة خاصة.

## الواجهات

جميع المسارات التالية تحت /api/v1. تُستخدم جلسة المتصفح وملف الارتباط وX-CSRF-TOKEN لكل POST. يُرسل JSON مع Accept بقيمة application/json، وتستخدم الملفات multipart/form-data.

| المسار | الغرض |
|---|---|
| GET state | إعدادات عامة وكتالوج وحالة حساب مقيدة بالدور |
| POST login | phone ثم phone وotp، أو demo باسم الدور التجريبي |
| POST logout | إنهاء الجلسة |
| POST join وtrack | تسجيل شريك، ثم متابعة عبر code وphone |
| GET vehicle/{vin} وareas?city= | البحث التجريبي عن سيارة أو مناطق |
| POST upload | إرجاع path لصورة في حقل file |
| POST import | ملف من عمودين وحقل type للقسم |
| POST export/{csv أو xlsx} | صفوف rows إلى ملف قابل للتنزيل |
| POST actions/create | make وmodel وyear وcity وterms وitems مع name وquality وqty لكل قطعة |
| POST actions/route وassign | توسيع التوجيه أو تحديد supplier وإسناد الموظف |
| POST actions/quote وapprove | order وitem مع تفاصيل العرض ثم quote وprice بالريال |
| POST actions/preview وpay | order وchoices تربط معرف كل قطعة بمعرف عرضها. يرد الخادم بالمبلغ due بالهللات. الدفع يضيف due وreference فريدًا وscenario بقيمة success أو pending أو failed |
| POST actions/ready وship وdeliver | order وitem وpin عند التسليم |
| POST actions/cancel وrate وticket وresolve | الإلغاء قبل الشراء، والتقييم، والتواصل والرد وقرار الاسترداد |
| POST actions/profile وaccount وvisit | الحساب والشركاء والزيارات |
| POST actions/settle | user وamount بالريال وreference فريد |
| POST actions/settings وcatalog وemployee وrole | إعدادات الإدارة والكتالوج والموظفون وصلاحيات المجموعات |

الاستجابات المتوقعة تشمل 403 لرفض الصلاحية، و404 لغياب السجل، و409 للتعارض، و422 لفشل التحقق، و429 لتجاوز حد المحاولات. راجع tests/Feature/MarketTest.php للأمثلة التنفيذية.

## حدود التشغيل

المحاكاة لا تتصل بمزود حقيقي. يتطلب الإطلاق العام استبدال الدخول التجريبي والتكاملات، والتأكد من اعتماد مزود الدفع وإشعاراته الموقعة والمطابقة، وتفعيل المصادقة الإضافية للإدارة، واختبار النسخ الاحتياطي والاستعادة والأداء. نموذج الموقع محلي تقديري، والرسائل تسجل في قاعدة البيانات. لا يُستخدم الرصيد لحفظ أموال حقيقية.

## تحديث واجهات المنصة

تستخدم شاشات React الحالة المقيّدة بالحساب تحت GET /api/v1/state. تتجدد البيانات بعد نجاح العملية، أو عند إعادة فتح النافذة أو الاستعلام الدوري كل 12 ثانية في التبويب النشط.

| العملية تحت POST /api/v1/actions | البيانات |
|---|---|
| simulate | parts بالريال وcommission وreward كنسب، النواتج بالهللات |
| settings | مفاتيح الإعدادات وreason عند تعديل القواعد المالية |
| banner | role وtitle وdescription وimage وbutton وtarget وactive |
| branch | name وcity وaddress وactive وprimary مع id للتعديل وuser للإدارة |
| withdraw | amount بالريال |
| payout | id وstatus بقيمة paid أو rejected، وreference إلزامي عند الاعتماد |
| create | intent بقيمة purchase أو inquiry وdue بالهللات للتسعير وshare_vin للموافقة وtrim وengine وposition داخل كل قطعة |
| ticket | type بقيمة exchange لطلب الاستبدال بعد التسليم |

يحدد الخادم source بقيمة workshop لمشتريات الورشة، وreferral للإحالات وdirect للطلب المباشر. يحدد isOwner صلاحية المشتري. يحجب الخادم رقم الهيكل عن المورد عند غياب الموافقة. تتحدد العمولات وقت إنشاء الطلب، وتبقى مفاتيح تشغيل الدفع والمحفظة والتوصيل خاضعة للحالة الحالية. ملف PHP المحلي مهيّأ لرفع صورة حتى 12 ميجابايت.
