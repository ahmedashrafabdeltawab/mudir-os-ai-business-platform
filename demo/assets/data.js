/* ── Demo dataset ─────────────────────────────────────────────────────────────
   Deterministic by construction: one seeded PRNG, one fixed "today". The same
   numbers appear on every reload and in both locales, so a demo can be paused
   mid-sentence and resumed, and a screenshot taken yesterday still matches.

   Every user-visible string is {en, ar}. Money is stored in minor units
   (piastres) and formatted at the edge — docs/00 D12: EGP rounding errors
   compound across roll-ups, so nothing here is a float.
   ─────────────────────────────────────────────────────────────────────────── */
(function (global) {
  "use strict";

  /* ── Deterministic randomness ──────────────────────────────────────────── */
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var DEMO_TODAY = new Date(Date.UTC(2026, 7, 1)); // 2026-08-01, fixed on purpose

  function dayOffset(n) {
    var d = new Date(DEMO_TODAY.getTime());
    d.setUTCDate(d.getUTCDate() + n);
    return d;
  }

  /** Business-shaped series: trend + weekly seasonality + bounded noise. */
  function series(opts) {
    var rnd = mulberry32(opts.seed);
    var out = [];
    for (var i = 0; i < opts.days; i++) {
      var date = dayOffset(-(opts.days - 1 - i));
      var trend = opts.base * (1 + (opts.growth || 0) * (i / opts.days));
      var dow = date.getUTCDay();
      // Friday is the Egyptian weekend low point; Sunday–Tuesday are the peak.
      var weekly = [1.04, 1.06, 1.05, 0.99, 0.94, 0.72, 0.86][dow];
      var noise = 1 + (rnd() - 0.5) * (opts.noise === undefined ? 0.18 : opts.noise);
      var value = trend * weekly * noise;
      // A recent step change on top of the trend. The dashboard's headline
      // insight says revenue is up 17% "driven by WhatsApp orders" — the series
      // has to actually contain that step, or the narrative and the KPI card
      // disagree in front of a customer.
      if (opts.uplift && i >= opts.days - 30) value *= opts.uplift;
      if (opts.spikeAt !== undefined && i === opts.spikeAt) value *= (opts.spike || 1.6);
      out.push({ date: date, value: Math.max(0, Math.round(value)) });
    }
    return out;
  }

  function sum(arr, key) {
    return arr.reduce(function (a, b) { return a + (key ? b[key] : b); }, 0);
  }

  /* ── Organisation & people ─────────────────────────────────────────────── */
  var orgs = [
    { id: "org_acme", name: { en: "Acme Trading", ar: "أكمي للتجارة" }, initials: "AT", industry: { en: "Wholesale & distribution", ar: "تجارة الجملة والتوزيع" }, plan: "Growth" },
    { id: "org_nile", name: { en: "Nile Clinics", ar: "عيادات النيل" }, initials: "NC", industry: { en: "Healthcare", ar: "الرعاية الصحية" }, plan: "Growth" },
    { id: "org_delta", name: { en: "Delta Fashion", ar: "دلتا للأزياء" }, initials: "DF", industry: { en: "Retail", ar: "التجزئة" }, plan: "Starter" }
  ];

  var user = { name: { en: "Ahmed", ar: "أحمد" }, full: { en: "Ahmed Ashraf", ar: "أحمد أشرف" }, initials: "AA", role: { en: "Owner", ar: "المالك" }, email: "ahmed@acmetrading.eg" };

  /* ── Core time series ──────────────────────────────────────────────────── */
  // 760 days, not 365: the longest range the UI offers is "last 12 months", and
  // that range needs a *previous* 12 months to compare against. With exactly a
  // year of history the comparison divides by zero and the KPI card reads
  // "▲ Infinity%" — which is what it did before this was extended.
  var DAYS = 760;
  var revenue  = series({ seed: 11, days: DAYS, base: 78500, growth: 0.90, noise: 0.22, uplift: 1.1135, spikeAt: 735, spike: 1.9 });
  var leads    = series({ seed: 22, days: DAYS, base: 6.3,   growth: 0.78, noise: 0.42, uplift: 0.994 });
  var messages = series({ seed: 33, days: DAYS, base: 126,   growth: 0.40, noise: 0.26, uplift: 0.9347 });
  //: "orders" here means deals won — it is what the conversion rate divides by leads.
  var orders   = series({ seed: 44, days: DAYS, base: 0.74,  growth: 0.66, noise: 0.34, uplift: 1.135 });
  var replyMin = series({ seed: 55, days: DAYS, base: 19.8,  growth: -0.55, noise: 0.30, uplift: 0.74 });

  function slice(s, days) { return s.slice(s.length - days); }

  /* ── Channels, funnel, products, questions, campaigns ──────────────────── */
  var channels = [
    { key: "whatsapp",  name: { en: "WhatsApp",  ar: "واتساب" },   share: 61, revenueShare: 54, colour: "var(--chart-4)" },
    { key: "instagram", name: { en: "Instagram", ar: "إنستجرام" }, share: 22, revenueShare: 24, colour: "var(--chart-6)" },
    { key: "messenger", name: { en: "Messenger", ar: "ماسنجر" },   share: 11, revenueShare: 14, colour: "var(--chart-1)" },
    { key: "email",     name: { en: "Email",     ar: "البريد" },    share: 6,  revenueShare: 8,  colour: "var(--chart-3)" }
  ];

  var funnel = [
    { key: "lead",        labelKey: "funnel.lead",        count: 342 },
    { key: "qualified",   labelKey: "funnel.qualified",   count: 189 },
    { key: "proposal",    labelKey: "funnel.proposal",    count: 96 },
    { key: "negotiation", labelKey: "funnel.negotiation", count: 61 },
    { key: "won",         labelKey: "funnel.won",         count: 43 }
  ];

  var products = [
    { name: { en: "Vitamin C Serum 30ml", ar: "سيروم فيتامين سي ٣٠ مل" }, mentions: 214, sold: 138, revenue: 41400000 },
    { name: { en: "Sunscreen SPF 50",      ar: "واقي شمس SPF 50" },        mentions: 187, sold: 191, revenue: 38200000 },
    { name: { en: "Hair Oil 200ml",        ar: "زيت شعر ٢٠٠ مل" },          mentions: 154, sold: 122, revenue: 24400000 },
    { name: { en: "Face Wash Gel",         ar: "غسول وجه جل" },             mentions: 131, sold: 168, revenue: 20160000 },
    { name: { en: "Night Cream 50ml",      ar: "كريم ليلي ٥٠ مل" },         mentions: 98,  sold: 74,  revenue: 22200000 }
  ];

  var questions = [
    { q: { en: "Do you ship to Alexandria?",       ar: "بتشحنوا لإسكندرية؟" },        count: 118, answered: "yes" },
    { q: { en: "Can I pay in instalments?",        ar: "ينفع أقسّط؟" },                count: 94,  answered: "no" },
    { q: { en: "What is the return policy?",       ar: "إيه سياسة الاسترجاع؟" },       count: 71,  answered: "yes" },
    { q: { en: "Do you offer bulk pricing?",       ar: "في أسعار جملة؟" },             count: 55,  answered: "partial" },
    { q: { en: "How long does delivery take?",     ar: "التوصيل بياخد قد إيه؟" },      count: 49,  answered: "yes" },
    { q: { en: "Is the product original?",         ar: "المنتج أصلي؟" },               count: 38,  answered: "yes" },
    { q: { en: "Do you have a branch in Tanta?",   ar: "عندكم فرع في طنطا؟" },         count: 27,  answered: "no" }
  ];

  var campaigns = [
    { name: { en: "Ramadan Offer",  ar: "عرض رمضان" },      spend: 4800000, revenue: 16320000, roas: 3.4, trend: "up" },
    { name: { en: "Summer Skin",    ar: "بشرة الصيف" },      spend: 3200000, revenue: 8960000,  roas: 2.8, trend: "up" },
    { name: { en: "Back to School", ar: "العودة للمدارس" },  spend: 2600000, revenue: 2860000,  roas: 1.1, trend: "down" },
    { name: { en: "Retargeting — cart", ar: "استهداف السلة" }, spend: 1400000, revenue: 6580000, roas: 4.7, trend: "up" }
  ];

  /* ── Insights ──────────────────────────────────────────────────────────── */
  var insights = [
    {
      id: "ins_1", tone: "success", severity: "high",
      title: { en: "Sales are up 17.4% this month", ar: "المبيعات ارتفعت ١٧٫٤٪ هذا الشهر" },
      body: {
        en: "Driven almost entirely by WhatsApp orders, which grew from 41% to 54% of revenue. The Ramadan Offer campaign accounts for EGP 163,200 of the increase.",
        ar: "السبب الأساسي طلبات واتساب، التي ارتفعت من ٤١٪ إلى ٥٤٪ من المبيعات. حملة عرض رمضان وحدها مسؤولة عن ١٦٣٬٢٠٠ جنيه من الزيادة."
      },
      evidence: { records: 1284, from: "2026-07-02", to: "2026-08-01", metric: "revenue" }
    },
    {
      id: "ins_2", tone: "warning", severity: "critical",
      title: { en: "Customers go quiet after asking about instalments", ar: "العملاء يصمتون بعد السؤال عن التقسيط" },
      body: {
        en: "Of 94 conversations that mentioned instalments, 61 stopped replying within 10 minutes. You have no document covering instalment options, so the AI refuses to answer.",
        ar: "من ٩٤ محادثة ذكرت التقسيط، توقفت ٦١ عن الرد خلال ١٠ دقائق. لا يوجد لديك مستند يغطي أنظمة التقسيط، لذلك يرفض الذكاء الاصطناعي الإجابة."
      },
      evidence: { records: 94, from: "2026-07-02", to: "2026-08-01", metric: "conversations" }
    },
    {
      id: "ins_3", tone: "success", severity: "medium",
      title: { en: "First replies are 31% faster", ar: "أول رد أصبح أسرع بنسبة ٣١٪" },
      body: {
        en: "Median first reply is now 6 minutes 12 seconds, down from 9 minutes 2 seconds. The night-shift automation covers 20:00–08:00, which used to be your slowest window.",
        ar: "متوسط أول رد أصبح ٦ دقائق و١٢ ثانية بدلاً من ٩ دقائق ودقيقتين. أتمتة الوردية الليلية تغطي ٢٠:٠٠–٠٨:٠٠، وهي أبطأ فترة كانت عندك."
      },
      evidence: { records: 5218, from: "2026-07-02", to: "2026-08-01", metric: "response_time" }
    },
    {
      id: "ins_4", tone: "warning", severity: "high",
      title: { en: "Back to School is losing money", ar: "حملة العودة للمدارس تخسر" },
      body: {
        en: "Return on spend is 1.1 against a 2.5 target across four weeks and EGP 26,000 spent. Every other campaign is above 2.8.",
        ar: "العائد على الإنفاق ١٫١ مقابل هدف ٢٫٥ على مدى أربعة أسابيع و٢٦٬٠٠٠ جنيه إنفاق. كل الحملات الأخرى فوق ٢٫٨."
      },
      evidence: { records: 28, from: "2026-07-04", to: "2026-08-01", metric: "roas" }
    },
    {
      id: "ins_5", tone: "info", severity: "medium",
      title: { en: "Alexandria is your fastest-growing governorate", ar: "الإسكندرية أسرع محافظاتك نمواً" },
      body: {
        en: "Orders from Alexandria grew 62% in 30 days and now make up 18% of revenue, with no advertising targeted there.",
        ar: "طلبات الإسكندرية نمت ٦٢٪ خلال ٣٠ يوماً وأصبحت ١٨٪ من المبيعات، بدون أي إعلانات موجهة لها."
      },
      evidence: { records: 231, from: "2026-07-02", to: "2026-08-01", metric: "orders" }
    }
  ];

  /* ── Conversations ─────────────────────────────────────────────────────── */
  var conversations = [
    {
      id: "c1", channel: "whatsapp", status: "waiting", unread: true, assignee: null,
      name: { en: "Mona Saleh", ar: "منى صالح" }, phone: "+20 100 234 5567",
      preview: { en: "Is the Vitamin C serum available in 50ml?", ar: "سيروم فيتامين سي متوفر ٥٠ مل؟" },
      minutesAgo: 4, firstReplyMin: 3,
      messages: [
        { from: "in", at: -18, text: { en: "Hello, good evening 🌙", ar: "مساء الخير 🌙" } },
        { from: "in", at: -17, text: { en: "Is the Vitamin C serum available in 50ml?", ar: "سيروم فيتامين سي متوفر ٥٠ مل؟" } },
        { from: "out", at: -14, text: { en: "Good evening! We carry the Vitamin C serum in 30ml only right now. It is EGP 300 and in stock.", ar: "مساء النور! سيروم فيتامين سي متوفر عندنا ٣٠ مل بس دلوقتي. سعره ٣٠٠ جنيه ومتوفر." } },
        { from: "in", at: -4, text: { en: "And do you deliver to Alexandria?", ar: "وبتوصلوا إسكندرية؟" } }
      ],
      suggestion: {
        text: {
          en: "Yes — we deliver to Alexandria in 2 to 3 working days for EGP 60, and delivery is free on orders above EGP 1,000.",
          ar: "أيوه — بنوصّل لإسكندرية خلال يومين لتلاتة أيام عمل بـ٦٠ جنيه، والتوصيل مجاني للطلبات فوق ١٠٠٠ جنيه."
        },
        confidence: "high", basedOn: 46,
        citations: [
          { doc: { en: "Shipping & Delivery", ar: "الشحن والتوصيل" }, page: 1 },
          { doc: { en: "Price List 2026", ar: "قائمة الأسعار ٢٠٢٦" }, page: 4 }
        ]
      }
    },
    {
      id: "c2", channel: "instagram", status: "waiting", unread: true, assignee: null,
      name: { en: "Karim Fathy", ar: "كريم فتحي" }, phone: "@karim.fathy",
      preview: { en: "Can I pay in instalments?", ar: "ينفع أقسّط؟" },
      minutesAgo: 11, firstReplyMin: 8,
      messages: [
        { from: "in", at: -12, text: { en: "I want the full skincare set", ar: "عايز الطقم الكامل للعناية بالبشرة" } },
        { from: "in", at: -11, text: { en: "Can I pay in instalments?", ar: "ينفع أقسّط؟" } }
      ],
      refusal: true
    },
    {
      id: "c3", channel: "whatsapp", status: "mine", unread: false, assignee: { en: "Ahmed", ar: "أحمد" },
      name: { en: "Salma Ibrahim", ar: "سلمى إبراهيم" }, phone: "+20 111 998 4432",
      preview: { en: "Order 4821 arrived damaged", ar: "الطلب ٤٨٢١ وصل تالف" },
      minutesAgo: 46, firstReplyMin: 2,
      messages: [
        { from: "in", at: -52, text: { en: "Order 4821 arrived and the bottle is broken", ar: "الطلب ٤٨٢١ وصل والزجاجة مكسورة" } },
        { from: "out", at: -50, text: { en: "I am very sorry about that. Could you send a photo so I can arrange a replacement right away?", ar: "أنا آسف جداً على ده. ممكن تبعتيلي صورة عشان أظبط الاستبدال فوراً؟" } },
        { from: "in", at: -46, text: { en: "Sent 📷", ar: "بعتّها 📷" } }
      ],
      suggestion: {
        text: {
          en: "Thank you — a replacement is on its way and will reach you within 2 working days at no cost. Your return reference is RTN-4821.",
          ar: "شكراً — البديل في الطريق وهيوصلك خلال يومين عمل بدون أي تكلفة. رقم مرجع الاسترجاع RTN-4821."
        },
        confidence: "high", basedOn: 31,
        citations: [{ doc: { en: "Return Policy", ar: "سياسة الاسترجاع" }, page: 2 }]
      }
    },
    {
      id: "c4", channel: "messenger", status: "unassigned", unread: false, assignee: null,
      name: { en: "Hassan Nabil", ar: "حسن نبيل" }, phone: "Messenger",
      preview: { en: "Do you offer wholesale pricing for 100 units?", ar: "في سعر جملة لـ١٠٠ قطعة؟" },
      minutesAgo: 92, firstReplyMin: 14,
      messages: [
        { from: "in", at: -95, text: { en: "Hello, I run a pharmacy in Tanta", ar: "أهلاً، أنا عندي صيدلية في طنطا" } },
        { from: "in", at: -92, text: { en: "Do you offer wholesale pricing for 100 units?", ar: "في سعر جملة لـ١٠٠ قطعة؟" } }
      ],
      suggestion: {
        text: {
          en: "For 100 units we can offer a wholesale rate, but the exact figure depends on the product mix. I have flagged this for the sales team, who will confirm within the hour.",
          ar: "لـ١٠٠ قطعة نقدر نعمل سعر جملة، بس الرقم بالظبط بيعتمد على تشكيلة المنتجات. حوّلت الموضوع لفريق المبيعات وهيأكدوا خلال ساعة."
        },
        confidence: "medium", basedOn: 9,
        citations: [{ doc: { en: "Wholesale Terms (draft)", ar: "شروط الجملة (مسودة)" }, page: 1 }]
      }
    },
    {
      id: "c5", channel: "email", status: "closed", unread: false, assignee: { en: "Nour", ar: "نور" },
      name: { en: "Yasmine Adel", ar: "ياسمين عادل" }, phone: "yasmine@example.com",
      preview: { en: "Invoice for July orders", ar: "فاتورة طلبات يوليو" },
      minutesAgo: 1440, firstReplyMin: 22,
      messages: [
        { from: "in", at: -1500, text: { en: "Could you send the invoice for our July orders?", ar: "ممكن تبعتوا فاتورة طلبات يوليو؟" } },
        { from: "out", at: -1478, text: { en: "Attached — invoice INV-2026-0741 for EGP 84,200. Let me know if you need it split by branch.", ar: "مرفقة — فاتورة INV-2026-0741 بقيمة ٨٤٬٢٠٠ جنيه. قوليلي لو محتاجة تقسيمها حسب الفرع." } },
        { from: "in", at: -1440, text: { en: "Perfect, thank you", ar: "تمام، شكراً" } }
      ]
    },
    {
      id: "c6", channel: "whatsapp", status: "unassigned", unread: true, assignee: null,
      name: { en: "Omar Sherif", ar: "عمر شريف" }, phone: "+20 122 776 1180",
      preview: { en: "When does the Ramadan offer end?", ar: "عرض رمضان بينتهي إمتى؟" },
      minutesAgo: 7, firstReplyMin: 5,
      messages: [
        { from: "in", at: -7, text: { en: "When does the Ramadan offer end?", ar: "عرض رمضان بينتهي إمتى؟" } }
      ],
      suggestion: {
        text: { en: "The Ramadan offer runs until the end of this month. It gives 20% off any two items.", ar: "عرض رمضان مستمر لآخر الشهر ده. بيديك خصم ٢٠٪ على أي قطعتين." },
        confidence: "high", basedOn: 22,
        citations: [{ doc: { en: "Current Offers", ar: "العروض الحالية" }, page: 1 }]
      }
    }
  ];

  /* ── CRM ───────────────────────────────────────────────────────────────── */
  var stages = [
    { key: "lead", labelKey: "funnel.lead", prob: 0.1 },
    { key: "qualified", labelKey: "funnel.qualified", prob: 0.3 },
    { key: "proposal", labelKey: "funnel.proposal", prob: 0.5 },
    { key: "negotiation", labelKey: "funnel.negotiation", prob: 0.75 },
    { key: "won", labelKey: "funnel.won", prob: 1 }
  ];

  var firstNames = [
    { en: "Mona", ar: "منى" }, { en: "Karim", ar: "كريم" }, { en: "Salma", ar: "سلمى" },
    { en: "Hassan", ar: "حسن" }, { en: "Yasmine", ar: "ياسمين" }, { en: "Omar", ar: "عمر" },
    { en: "Nourhan", ar: "نورهان" }, { en: "Tarek", ar: "طارق" }, { en: "Dina", ar: "دينا" },
    { en: "Mahmoud", ar: "محمود" }, { en: "Aya", ar: "آية" }, { en: "Sherif", ar: "شريف" },
    { en: "Heba", ar: "هبة" }, { en: "Amr", ar: "عمرو" }, { en: "Rana", ar: "رنا" },
    { en: "Youssef", ar: "يوسف" }, { en: "Mariam", ar: "مريم" }, { en: "Khaled", ar: "خالد" }
  ];
  var lastNames = [
    { en: "Saleh", ar: "صالح" }, { en: "Fathy", ar: "فتحي" }, { en: "Ibrahim", ar: "إبراهيم" },
    { en: "Nabil", ar: "نبيل" }, { en: "Adel", ar: "عادل" }, { en: "Sherif", ar: "شريف" },
    { en: "Mansour", ar: "منصور" }, { en: "Gaber", ar: "جابر" }, { en: "Zaki", ar: "زكي" },
    { en: "Radwan", ar: "رضوان" }, { en: "Hegazy", ar: "حجازي" }, { en: "Sabry", ar: "صبري" }
  ];
  var companies = [
    { en: "El Salam Pharmacy", ar: "صيدلية السلام" }, { en: "Cairo Beauty Store", ar: "متجر القاهرة للتجميل" },
    { en: "Delta Distribution", ar: "دلتا للتوزيع" }, { en: "Alex Care Center", ar: "مركز إسكندرية للعناية" },
    { en: "Nile Pharma", ar: "النيل فارما" }, { en: "Tanta Wholesale", ar: "طنطا للجملة" },
    { en: "Zamalek Clinic", ar: "عيادة الزمالك" }, { en: "Maadi Retail Group", ar: "مجموعة المعادي للتجزئة" },
    { en: "Giza Trading Co.", ar: "شركة الجيزة للتجارة" }, { en: "Port Said Supplies", ar: "بورسعيد للتوريدات" }
  ];
  var cities = [
    { en: "Cairo", ar: "القاهرة" }, { en: "Alexandria", ar: "الإسكندرية" }, { en: "Giza", ar: "الجيزة" },
    { en: "Tanta", ar: "طنطا" }, { en: "Mansoura", ar: "المنصورة" }, { en: "Port Said", ar: "بورسعيد" }
  ];
  var owners = [
    { en: "Ahmed", ar: "أحمد" }, { en: "Nour", ar: "نور" }, { en: "Sales AI", ar: "ذكاء المبيعات" }
  ];

  var contacts = (function () {
    var rnd = mulberry32(909);
    var out = [];
    for (var i = 0; i < 58; i++) {
      var fn = firstNames[Math.floor(rnd() * firstNames.length)];
      var ln = lastNames[Math.floor(rnd() * lastNames.length)];
      var co = companies[Math.floor(rnd() * companies.length)];
      var st = stages[Math.floor(rnd() * stages.length)];
      var ch = channels[Math.floor(rnd() * channels.length)];
      out.push({
        id: "ct_" + i,
        name: { en: fn.en + " " + ln.en, ar: fn.ar + " " + ln.ar },
        initials: fn.en[0] + ln.en[0],
        company: co,
        city: cities[Math.floor(rnd() * cities.length)],
        phone: "+20 1" + (Math.floor(rnd() * 3) === 0 ? "0" : Math.floor(rnd() * 3) === 1 ? "1" : "2") +
               String(Math.floor(rnd() * 90000000) + 10000000),
        stage: st.key,
        value: Math.round((4000 + rnd() * 180000)) * 100,
        owner: owners[Math.floor(rnd() * owners.length)],
        source: ch,
        daysAgo: Math.floor(rnd() * 42),
        tags: rnd() > 0.6 ? ["vip"] : rnd() > 0.4 ? ["wholesale"] : []
      });
    }
    return out;
  })();

  /* ── Knowledge ─────────────────────────────────────────────────────────── */
  var documents = [
    { id: "d1", title: { en: "Price List 2026", ar: "قائمة الأسعار ٢٠٢٦" }, type: "xlsx", pages: 12, status: "ready", daysAgo: 2, uses: 1842, lang: "ar" },
    { id: "d2", title: { en: "Shipping & Delivery", ar: "الشحن والتوصيل" }, type: "pdf", pages: 3, status: "ready", daysAgo: 9, uses: 1204, lang: "ar" },
    { id: "d3", title: { en: "Return Policy", ar: "سياسة الاسترجاع" }, type: "pdf", pages: 2, status: "ready", daysAgo: 21, uses: 743, lang: "ar" },
    { id: "d4", title: { en: "Product Catalogue — Skincare", ar: "كتالوج المنتجات — العناية بالبشرة" }, type: "pdf", pages: 48, status: "ready", daysAgo: 5, uses: 2310, lang: "en" },
    { id: "d5", title: { en: "Current Offers", ar: "العروض الحالية" }, type: "docx", pages: 1, status: "ready", daysAgo: 1, uses: 588, lang: "ar" },
    { id: "d6", title: { en: "Wholesale Terms (draft)", ar: "شروط الجملة (مسودة)" }, type: "docx", pages: 4, status: "processing", daysAgo: 0, uses: 12, lang: "en" },
    { id: "d7", title: { en: "Branch Addresses", ar: "عناوين الفروع" }, type: "pdf", pages: 1, status: "ready", daysAgo: 64, uses: 316, lang: "ar" },
    { id: "d8", title: { en: "Supplier Invoices Q2 (scanned)", ar: "فواتير الموردين الربع الثاني (ممسوحة)" }, type: "pdf", pages: 96, status: "failed", daysAgo: 3, uses: 0, lang: "ar" }
  ];

  /* ── Automations ───────────────────────────────────────────────────────── */
  var automations = [
    { id: "a1", key: "whatsapp-first-reply", status: "active", critical: true, category: { en: "Customer service", ar: "خدمة العملاء" },
      name: { en: "Instant first reply on WhatsApp", ar: "رد فوري أول على واتساب" },
      desc: { en: "Answers within seconds using your documents, and hands over to a person when it is unsure.", ar: "يرد خلال ثوانٍ من مستنداتك، ويحوّل لموظف عند عدم التأكد." },
      schedule: { en: "Whenever a message arrives", ar: "عند وصول أي رسالة" }, runs24: 412, success: 99.3, lastRunMin: 2 },
    { id: "a2", key: "abandoned-cart", status: "active", critical: false, category: { en: "Sales", ar: "المبيعات" },
      name: { en: "Follow up on unfinished orders", ar: "متابعة الطلبات غير المكتملة" },
      desc: { en: "Sends one polite reminder two hours after a customer stops mid-order.", ar: "يرسل تذكيراً واحداً مهذباً بعد ساعتين من توقف العميل في منتصف الطلب." },
      schedule: { en: "Every hour", ar: "كل ساعة" }, runs24: 24, success: 100, lastRunMin: 18 },
    { id: "a3", key: "daily-owner-brief", status: "active", critical: false, category: { en: "Reporting", ar: "التقارير" },
      name: { en: "Morning summary for the owner", ar: "ملخص الصباح للمالك" },
      desc: { en: "Yesterday's numbers, what changed, and the one thing worth looking at.", ar: "أرقام أمس، وما الذي تغيّر، والشيء الوحيد الذي يستحق النظر." },
      schedule: { en: "Every day at 7:00 AM", ar: "كل يوم الساعة ٧:٠٠ صباحاً" }, runs24: 1, success: 100, lastRunMin: 540 },
    { id: "a4", key: "invoice-chase", status: "failing", critical: true, category: { en: "Finance", ar: "المالية" },
      name: { en: "Chase overdue invoices", ar: "متابعة الفواتير المتأخرة" },
      desc: { en: "Reminds customers three, seven and fourteen days after an invoice is due.", ar: "يذكّر العملاء بعد ثلاثة وسبعة وأربعة عشر يوماً من استحقاق الفاتورة." },
      schedule: { en: "Every day at 10:00 AM", ar: "كل يوم الساعة ١٠:٠٠ صباحاً" }, runs24: 1, success: 0, lastRunMin: 300,
      error: { en: "The accounting connection was rejected. Reconnect it and this runs again automatically.", ar: "تم رفض الاتصال بالمحاسبة. أعد الربط وسيعمل تلقائياً مرة أخرى." } },
    { id: "a5", key: "lead-scoring", status: "active", critical: false, category: { en: "Sales", ar: "المبيعات" },
      name: { en: "Score and route new leads", ar: "تقييم وتوجيه العملاء الجدد" },
      desc: { en: "Ranks every new lead and assigns it to whoever closes that type fastest.", ar: "يرتّب كل عميل جديد ويسنده لمن يغلق هذا النوع أسرع." },
      schedule: { en: "Whenever a lead is created", ar: "عند إنشاء أي عميل محتمل" }, runs24: 41, success: 97.6, lastRunMin: 6 },
    { id: "a6", key: "review-request", status: "paused", critical: false, category: { en: "Marketing", ar: "التسويق" },
      name: { en: "Ask for a review after delivery", ar: "طلب تقييم بعد التوصيل" },
      desc: { en: "Waits three days after delivery, then asks once.", ar: "ينتظر ثلاثة أيام بعد التوصيل ثم يسأل مرة واحدة." },
      schedule: { en: "Every day at 6:00 PM", ar: "كل يوم الساعة ٦:٠٠ مساءً" }, runs24: 0, success: 98.1, lastRunMin: 2880 },
    { id: "a7", key: "stock-alert", status: "active", critical: true, category: { en: "Operations", ar: "التشغيل" },
      name: { en: "Warn before a product runs out", ar: "تحذير قبل نفاد أي منتج" },
      desc: { en: "Compares stock against the last 14 days of demand and warns with enough time to reorder.", ar: "يقارن المخزون بطلب آخر ١٤ يوماً ويحذّر بوقت كافٍ لإعادة الطلب." },
      schedule: { en: "Every day at 8:00 AM", ar: "كل يوم الساعة ٨:٠٠ صباحاً" }, runs24: 1, success: 100, lastRunMin: 480 },
    { id: "a8", key: "appointment-reminder", status: "blocked", critical: false, category: { en: "Appointments", ar: "المواعيد" },
      name: { en: "Remind customers of appointments", ar: "تذكير العملاء بالمواعيد" },
      desc: { en: "Sends a reminder the evening before, with a one-tap way to reschedule.", ar: "يرسل تذكيراً مساء اليوم السابق، مع طريقة بضغطة واحدة لتغيير الموعد." },
      schedule: { en: "Every day at 7:00 PM", ar: "كل يوم الساعة ٧:٠٠ مساءً" }, runs24: 0, success: 0, lastRunMin: null,
      blockedBy: { en: "Google Calendar", ar: "تقويم جوجل" } },
    { id: "a9", key: "weekly-ads-report", status: "active", critical: false, category: { en: "Marketing", ar: "التسويق" },
      name: { en: "Weekly advertising report", ar: "تقرير الإعلانات الأسبوعي" },
      desc: { en: "What each campaign cost, what it returned, and which one to stop.", ar: "تكلفة كل حملة، وعائدها، وأيها يجب إيقافه." },
      schedule: { en: "Every Sunday at 9:00 AM", ar: "كل أحد الساعة ٩:٠٠ صباحاً" }, runs24: 0, success: 100, lastRunMin: 4320 },
    { id: "a10", key: "night-shift", status: "active", critical: true, category: { en: "Customer service", ar: "خدمة العملاء" },
      name: { en: "Night shift cover", ar: "تغطية الوردية الليلية" },
      desc: { en: "Handles messages between 8 PM and 8 AM and summarises them for the morning.", ar: "يتعامل مع الرسائل بين ٨ مساءً و٨ صباحاً ويلخصها للصباح." },
      schedule: { en: "Every night from 8:00 PM", ar: "كل ليلة من ٨:٠٠ مساءً" }, runs24: 138, success: 99.1, lastRunMin: 62 }
  ];

  var runLog = (function () {
    var rnd = mulberry32(707);
    var out = [];
    var results = ["ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "warn", "fail"];
    for (var i = 0; i < 24; i++) {
      out.push({
        minutesAgo: i * 17 + Math.floor(rnd() * 9),
        result: results[Math.floor(rnd() * results.length)],
        durationMs: 240 + Math.floor(rnd() * 3400),
        summary: {
          en: ["Replied to 3 messages", "Sent 1 reminder", "Updated 2 contacts", "No action needed", "Created 1 deal"][Math.floor(rnd() * 5)],
          ar: ["ردّ على ٣ رسائل", "أرسل تذكيراً واحداً", "حدّث جهتي اتصال", "لا حاجة لأي إجراء", "أنشأ صفقة واحدة"][Math.floor(rnd() * 5)]
        }
      });
    }
    return out;
  })();

  /* ── Marketplace ───────────────────────────────────────────────────────── */
  var marketCategories = [
    { key: "all", label: { en: "All", ar: "الكل" } },
    { key: "service", label: { en: "Customer service", ar: "خدمة العملاء" } },
    { key: "sales", label: { en: "Sales", ar: "المبيعات" } },
    { key: "marketing", label: { en: "Marketing", ar: "التسويق" } },
    { key: "finance", label: { en: "Finance", ar: "المالية" } },
    { key: "ops", label: { en: "Operations", ar: "التشغيل" } },
    { key: "appointments", label: { en: "Appointments", ar: "المواعيد" } }
  ];

  var templates = [
    { id: "t1", cat: "service", icon: "💬", installed: true, installs: 1840, name: { en: "Instant first reply", ar: "رد فوري أول" }, desc: { en: "Answer in seconds from your own documents, in Arabic or English.", ar: "رد خلال ثوانٍ من مستنداتك أنت، بالعربية أو الإنجليزية." }, needs: ["WhatsApp"] },
    { id: "t2", cat: "sales", icon: "🛒", installed: true, installs: 1210, name: { en: "Unfinished order follow-up", ar: "متابعة الطلبات غير المكتملة" }, desc: { en: "One polite nudge two hours later, never more.", ar: "تذكير واحد مهذب بعد ساعتين، ولا أكثر." }, needs: ["WhatsApp", "Shopify"] },
    { id: "t3", cat: "finance", icon: "🧾", installed: true, installs: 640, name: { en: "Overdue invoice chase", ar: "متابعة الفواتير المتأخرة" }, desc: { en: "Three reminders on a schedule you control, then a human handover.", ar: "ثلاثة تذكيرات بجدول تتحكم فيه، ثم تحويل لموظف." }, needs: ["Accounting"] },
    { id: "t4", cat: "appointments", icon: "📅", installed: false, installs: 980, name: { en: "Appointment reminders", ar: "تذكير بالمواعيد" }, desc: { en: "Evening-before reminder with one-tap rescheduling.", ar: "تذكير مساء اليوم السابق مع تغيير الموعد بضغطة." }, needs: ["Google Calendar", "WhatsApp"] },
    { id: "t5", cat: "marketing", icon: "⭐", installed: true, installs: 1520, name: { en: "Review request after delivery", ar: "طلب تقييم بعد التوصيل" }, desc: { en: "Asks once, three days after the parcel lands.", ar: "يسأل مرة واحدة بعد ثلاثة أيام من وصول الطلب." }, needs: ["WhatsApp"] },
    { id: "t6", cat: "ops", icon: "📦", installed: true, installs: 720, name: { en: "Low stock warning", ar: "تحذير نفاد المخزون" }, desc: { en: "Warns with enough lead time to actually reorder.", ar: "يحذّر بوقت كافٍ لإعادة الطلب فعلاً." }, needs: ["Inventory"] },
    { id: "t7", cat: "sales", icon: "🎯", installed: true, installs: 890, name: { en: "Lead scoring and routing", ar: "تقييم وتوجيه العملاء" }, desc: { en: "Sends each lead to whoever closes that type fastest.", ar: "يوجّه كل عميل لمن يغلق هذا النوع أسرع." }, needs: [] },
    { id: "t8", cat: "service", icon: "🌙", installed: true, installs: 1130, name: { en: "Night shift cover", ar: "تغطية الوردية الليلية" }, desc: { en: "Nobody waits until morning for a first reply.", ar: "لا أحد ينتظر للصباح ليحصل على أول رد." }, needs: ["WhatsApp"] },
    { id: "t9", cat: "marketing", icon: "📊", installed: true, installs: 560, name: { en: "Weekly advertising report", ar: "تقرير الإعلانات الأسبوعي" }, desc: { en: "Spend, return, and the one campaign to stop.", ar: "الإنفاق والعائد والحملة التي يجب إيقافها." }, needs: ["Meta Ads"] },
    { id: "t10", cat: "service", icon: "🗣️", installed: false, installs: 410, name: { en: "Complaint escalation", ar: "تصعيد الشكاوى" }, desc: { en: "Detects an angry customer and puts a manager in the thread.", ar: "يكتشف العميل الغاضب ويُدخل مديراً في المحادثة." }, needs: ["WhatsApp"] },
    { id: "t11", cat: "ops", icon: "🚚", installed: false, installs: 380, name: { en: "Delivery status updates", ar: "تحديثات حالة التوصيل" }, desc: { en: "Tells the customer where the parcel is without them asking.", ar: "يخبر العميل أين طلبه بدون أن يسأل." }, needs: ["Bosta"] },
    { id: "t12", cat: "finance", icon: "💰", installed: false, installs: 290, name: { en: "Daily cash summary", ar: "ملخص النقدية اليومي" }, desc: { en: "What came in, what went out, what is still owed.", ar: "ما دخل، وما خرج، وما لم يُحصّل بعد." }, needs: ["Accounting"] },
    { id: "t13", cat: "sales", icon: "🔁", installed: false, installs: 340, name: { en: "Win-back dormant customers", ar: "استعادة العملاء الخاملين" }, desc: { en: "Reaches out once to anyone who has not ordered in 90 days.", ar: "يتواصل مرة واحدة مع من لم يطلب منذ ٩٠ يوماً." }, needs: ["WhatsApp"] },
    { id: "t14", cat: "appointments", icon: "⏰", installed: false, installs: 260, name: { en: "No-show recovery", ar: "متابعة عدم الحضور" }, desc: { en: "Offers a new slot the moment someone misses one.", ar: "يعرض موعداً جديداً فور تخلّف أحدهم." }, needs: ["Google Calendar"] },
    { id: "t15", cat: "marketing", icon: "📣", installed: false, installs: 470, name: { en: "New-arrival broadcast", ar: "إعلان المنتجات الجديدة" }, desc: { en: "Tells the right customers, not all of them.", ar: "يخبر العملاء المناسبين، لا الجميع." }, needs: ["WhatsApp"] }
  ];

  /* ── Ads planner ───────────────────────────────────────────────────────── */
  var adObjectives = [
    { key: "messages", label: { en: "Messages", ar: "رسائل" }, history: 184 },
    { key: "leads", label: { en: "Lead forms", ar: "نماذج تسجيل" }, history: 96 },
    { key: "sales", label: { en: "Sales", ar: "مبيعات" }, history: 142 },
    { key: "awareness", label: { en: "Awareness", ar: "وعي بالعلامة" }, history: 11 }
  ];

  var adPolicyRules = [
    { id: "meta.health.before_after", ok: true,  label: { en: "No before-and-after images", ar: "لا صور قبل وبعد" } },
    { id: "meta.claims.absolute", ok: true, label: { en: "No absolute results claims", ar: "لا ادعاءات نتائج مطلقة" } },
    { id: "meta.personal.attributes", ok: true, label: { en: "No personal attributes implied", ar: "لا تلميح لصفات شخصية" } },
    { id: "meta.text.overlay", ok: true, label: { en: "Image text within limits", ar: "نص الصورة ضمن الحد" } }
  ];

  /* ── AI staff ──────────────────────────────────────────────────────────── */
  var employees = [
    { id: "e1", roleKey: "emp.role.support", icon: "🎧", autonomy: "auto", handled: 412, accuracy: 96,
      name: { en: "Salma — Customer service", ar: "سلمى — خدمة العملاء" },
      desc: { en: "Answers questions from your documents and escalates anything it is unsure about.", ar: "تجيب من مستنداتك وتصعّد أي شيء غير متأكدة منه." } },
    { id: "e2", roleKey: "emp.role.sales", icon: "📈", autonomy: "approve", handled: 41, accuracy: 88,
      name: { en: "Tarek — Sales", ar: "طارق — المبيعات" },
      desc: { en: "Qualifies leads, prepares quotes and books calls. You approve before anything is sent.", ar: "يؤهّل العملاء ويجهّز عروض الأسعار ويحجز المكالمات. أنت توافق قبل أي إرسال." } },
    { id: "e3", roleKey: "emp.role.finance", icon: "🧮", autonomy: "approve", handled: 18, accuracy: 94,
      name: { en: "Hoda — Finance", ar: "هدى — المالية" },
      desc: { en: "Chases invoices, flags unusual spend and prepares the daily cash summary.", ar: "تتابع الفواتير وتنبّه للمصروفات غير المعتادة وتجهّز ملخص النقدية اليومي." } },
    { id: "e4", roleKey: "emp.role.marketing", icon: "📣", autonomy: "suggest", handled: 9, accuracy: 81,
      name: { en: "Youssef — Marketing", ar: "يوسف — التسويق" },
      desc: { en: "Drafts campaigns, checks them against the rules and reports on what worked.", ar: "يكتب مسودات الحملات ويفحصها ضد القواعد ويقرّر ما الذي نجح." } },
    { id: "e5", roleKey: "emp.role.ops", icon: "📦", autonomy: "auto", handled: 64, accuracy: 99,
      name: { en: "Mahmoud — Operations", ar: "محمود — التشغيل" },
      desc: { en: "Watches stock, delivery times and anything that would make a customer wait.", ar: "يراقب المخزون وأوقات التوصيل وأي شيء يجعل العميل ينتظر." } }
  ];

  var employeeActivity = [
    { minutesAgo: 3,  who: "e1", text: { en: "Answered a question about delivery to Alexandria", ar: "أجاب عن سؤال حول التوصيل لإسكندرية" }, tone: "ok" },
    { minutesAgo: 11, who: "e2", text: { en: "Prepared a quote for El Salam Pharmacy — waiting for your approval", ar: "جهّز عرض سعر لصيدلية السلام — بانتظار موافقتك" }, tone: "pending" },
    { minutesAgo: 26, who: "e1", text: { en: "Refused to answer a question about instalments and asked a human to step in", ar: "رفض الإجابة عن سؤال التقسيط وطلب تدخل موظف" }, tone: "warn" },
    { minutesAgo: 48, who: "e5", text: { en: "Warned that Sunscreen SPF 50 covers 6 more days of demand", ar: "حذّر أن واقي الشمس SPF 50 يكفي ٦ أيام إضافية فقط" }, tone: "warn" },
    { minutesAgo: 92, who: "e3", text: { en: "Sent a reminder for invoice INV-2026-0733", ar: "أرسل تذكيراً لفاتورة INV-2026-0733" }, tone: "ok" }
  ];

  /* ── Connections ───────────────────────────────────────────────────────── */
  var connectors = [
    { id: "whatsapp", icon: "🟢", status: "connected", unlocks: 19, syncMin: 1, name: { en: "WhatsApp Business", ar: "واتساب للأعمال" }, cat: { en: "Messaging", ar: "المراسلة" } },
    { id: "instagram", icon: "📷", status: "connected", unlocks: 8, syncMin: 3, name: { en: "Instagram", ar: "إنستجرام" }, cat: { en: "Messaging", ar: "المراسلة" } },
    { id: "messenger", icon: "💬", status: "connected", unlocks: 8, syncMin: 3, name: { en: "Facebook Messenger", ar: "ماسنجر فيسبوك" }, cat: { en: "Messaging", ar: "المراسلة" } },
    { id: "metaads", icon: "📊", status: "connected", unlocks: 6, syncMin: 12, name: { en: "Meta Ads", ar: "إعلانات ميتا" }, cat: { en: "Advertising", ar: "الإعلانات" } },
    { id: "shopify", icon: "🛍️", status: "connected", unlocks: 11, syncMin: 5, name: { en: "Shopify", ar: "شوبيفاي" }, cat: { en: "Store", ar: "المتجر" } },
    { id: "accounting", icon: "🧾", status: "error", unlocks: 7, syncMin: 320, name: { en: "Accounting", ar: "المحاسبة" }, cat: { en: "Finance", ar: "المالية" } },
    { id: "gcal", icon: "📅", status: "disconnected", unlocks: 5, syncMin: null, name: { en: "Google Calendar", ar: "تقويم جوجل" }, cat: { en: "Scheduling", ar: "الجدولة" } },
    { id: "bosta", icon: "🚚", status: "disconnected", unlocks: 4, syncMin: null, name: { en: "Bosta Shipping", ar: "بوسطة للشحن" }, cat: { en: "Delivery", ar: "التوصيل" } },
    { id: "gsheets", icon: "📗", status: "connected", unlocks: 3, syncMin: 22, name: { en: "Google Sheets", ar: "جداول جوجل" }, cat: { en: "Data", ar: "البيانات" } },
    { id: "gmail", icon: "✉️", status: "connected", unlocks: 4, syncMin: 2, name: { en: "Email", ar: "البريد الإلكتروني" }, cat: { en: "Messaging", ar: "المراسلة" } },
    { id: "paymob", icon: "💳", status: "disconnected", unlocks: 3, syncMin: null, name: { en: "Paymob", ar: "باي موب" }, cat: { en: "Payments", ar: "المدفوعات" } },
    { id: "slack", icon: "🔔", status: "disconnected", unlocks: 2, syncMin: null, name: { en: "Slack", ar: "سلاك" }, cat: { en: "Internal", ar: "داخلي" } }
  ];

  /* ── Alerts ────────────────────────────────────────────────────────────── */
  var alerts = [
    { id: "al1", severity: "critical", status: "open", minutesAgo: 42, source: { en: "Finance", ar: "المالية" },
      title: { en: "Invoice chasing stopped working", ar: "متابعة الفواتير توقفت" },
      body: { en: "The accounting connection was rejected this morning. EGP 184,000 across 11 overdue invoices is not being chased.", ar: "تم رفض الاتصال بالمحاسبة هذا الصباح. ١٨٤٬٠٠٠ جنيه في ١١ فاتورة متأخرة بدون متابعة." },
      action: { en: "Reconnect accounting", ar: "أعد ربط المحاسبة" }, route: "#/integrations" },
    { id: "al2", severity: "high", status: "open", minutesAgo: 130, source: { en: "Operations", ar: "التشغيل" },
      title: { en: "Sunscreen SPF 50 runs out in 6 days", ar: "واقي الشمس SPF 50 ينفد خلال ٦ أيام" },
      body: { en: "At the last 14 days of demand, stock covers 6 more days. Your supplier takes 9 days.", ar: "بمعدل طلب آخر ١٤ يوماً، المخزون يكفي ٦ أيام. المورد يستغرق ٩ أيام." },
      action: { en: "See product", ar: "اعرض المنتج" }, route: "#/analytics" },
    { id: "al3", severity: "high", status: "open", minutesAgo: 260, source: { en: "Marketing", ar: "التسويق" },
      title: { en: "Back to School is below its target return", ar: "حملة العودة للمدارس تحت العائد المستهدف" },
      body: { en: "Return on spend has been 1.1 for four weeks against a 2.5 target. EGP 26,000 spent.", ar: "العائد على الإنفاق ١٫١ منذ أربعة أسابيع مقابل هدف ٢٫٥. تم إنفاق ٢٦٬٠٠٠ جنيه." },
      action: { en: "Open ads planner", ar: "افتح مخطط الإعلانات" }, route: "#/ads" },
    { id: "al4", severity: "medium", status: "acknowledged", minutesAgo: 380, source: { en: "Knowledge", ar: "المعرفة" },
      title: { en: "A document could not be read", ar: "تعذّرت قراءة مستند" },
      body: { en: "«Supplier Invoices Q2 (scanned)» is a scan without text. Upload a text version or we can read it as images.", ar: "«فواتير الموردين الربع الثاني (ممسوحة)» ملف ممسوح بدون نص. ارفع نسخة نصية أو يمكننا قراءته كصور." },
      action: { en: "Open Knowledge", ar: "افتح المعرفة" }, route: "#/knowledge" },
    { id: "al5", severity: "medium", status: "open", minutesAgo: 700, source: { en: "Customer service", ar: "خدمة العملاء" },
      title: { en: "61 customers went quiet after asking about instalments", ar: "٦١ عميلاً صمتوا بعد السؤال عن التقسيط" },
      body: { en: "There is no document covering instalments, so the AI refuses. Adding one would recover these conversations.", ar: "لا يوجد مستند يغطي التقسيط، لذلك يرفض الذكاء الاصطناعي. إضافة مستند ستستعيد هذه المحادثات." },
      action: { en: "Add a document", ar: "أضف مستنداً" }, route: "#/knowledge" },
    { id: "al6", severity: "low", status: "resolved", minutesAgo: 2100, source: { en: "Platform", ar: "المنصة" },
      title: { en: "Instagram reconnected", ar: "تمت إعادة ربط إنستجرام" },
      body: { en: "The connection expired and was renewed automatically. No messages were missed.", ar: "انتهت صلاحية الاتصال وتم تجديده تلقائياً. لم تفت أي رسالة." },
      action: null, route: null }
  ];

  var notifications = [
    { id: "n1", unread: true,  minutesAgo: 4,  icon: "💬", text: { en: "Mona Saleh is waiting for a reply", ar: "منى صالح بانتظار رد" }, route: "#/support" },
    { id: "n2", unread: true,  minutesAgo: 42, icon: "⚠️", text: { en: "Invoice chasing stopped working", ar: "متابعة الفواتير توقفت" }, route: "#/alerts" },
    { id: "n3", unread: true,  minutesAgo: 61, icon: "📈", text: { en: "Sales passed EGP 4.8M this month", ar: "المبيعات تجاوزت ٤٫٨ مليون جنيه هذا الشهر" }, route: "#/dashboard" },
    { id: "n4", unread: false, minutesAgo: 180, icon: "🤖", text: { en: "Tarek prepared a quote for your approval", ar: "طارق جهّز عرض سعر بانتظار موافقتك" }, route: "#/employees" },
    { id: "n5", unread: false, minutesAgo: 540, icon: "📊", text: { en: "Your morning summary is ready", ar: "ملخص الصباح جاهز" }, route: "#/dashboard" }
  ];

  /* ── Team & health ─────────────────────────────────────────────────────── */
  var team = [
    { name: { en: "Ahmed Ashraf", ar: "أحمد أشرف" }, email: "ahmed@acmetrading.eg", role: { en: "Owner", ar: "مالك" }, initials: "AA", lastActiveMin: 0 },
    { name: { en: "Nour Hassan", ar: "نور حسن" }, email: "nour@acmetrading.eg", role: { en: "Administrator", ar: "مسؤول" }, initials: "NH", lastActiveMin: 24 },
    { name: { en: "Mostafa Kamal", ar: "مصطفى كمال" }, email: "mostafa@acmetrading.eg", role: { en: "Sales", ar: "مبيعات" }, initials: "MK", lastActiveMin: 96 },
    { name: { en: "Rana Sabry", ar: "رنا صبري" }, email: "rana@acmetrading.eg", role: { en: "Customer service", ar: "خدمة عملاء" }, initials: "RS", lastActiveMin: 8 },
    { name: { en: "Hoda Zaki", ar: "هدى زكي" }, email: "hoda@acmetrading.eg", role: { en: "Finance", ar: "مالية" }, initials: "HZ", lastActiveMin: 1440 }
  ];

  /* Mirrors the shape returned by GET /v1/health/system so the demo page and the
     live page render from the same structure. */
  var healthComponents = [
    { key: "api", labelKey: "Application", category: "platform", status: "ok", critical: true, latency_ms: 12, uptime: 99.99 },
    { key: "database", labelKey: "Database", category: "data", status: "ok", critical: true, latency_ms: 3, uptime: 99.98 },
    { key: "redis", labelKey: "Cache", category: "data", status: "ok", critical: true, latency_ms: 1, uptime: 100 },
    { key: "storage", labelKey: "File storage", category: "data", status: "ok", critical: false, latency_ms: 28, uptime: 99.95 },
    { key: "workers", labelKey: "Workers", category: "processing", status: "ok", critical: true, latency_ms: 41, uptime: 99.97 },
    { key: "queues", labelKey: "Job queues", category: "processing", status: "ok", critical: false, latency_ms: 2, uptime: 100 },
    { key: "background_jobs", labelKey: "Scheduled jobs", category: "processing", status: "ok", critical: false, latency_ms: 6, uptime: 99.99 },
    { key: "automation_runtime", labelKey: "Automation engine", category: "external", status: "degraded", critical: false, latency_ms: 812, uptime: 99.1 },
    { key: "ai_providers", labelKey: "AI services", category: "external", status: "ok", critical: false, latency_ms: 340, uptime: 99.8 },
    { key: "accounting", labelKey: "Accounting connection", category: "external", status: "down", critical: false, latency_ms: 0, uptime: 88.4 },
    { key: "shipping", labelKey: "Shipping connection", category: "external", status: "not_configured", critical: false, latency_ms: 0, uptime: null }
  ];

  var healthLabels = {
    api: { en: "Application", ar: "التطبيق" },
    database: { en: "Database", ar: "قاعدة البيانات" },
    redis: { en: "Cache", ar: "الذاكرة المؤقتة" },
    storage: { en: "File storage", ar: "تخزين الملفات" },
    workers: { en: "Workers", ar: "المعالجات" },
    queues: { en: "Job queues", ar: "طوابير المهام" },
    background_jobs: { en: "Scheduled jobs", ar: "المهام المجدولة" },
    automation_runtime: { en: "Automation engine", ar: "محرك الأتمتة" },
    ai_providers: { en: "AI services", ar: "خدمات الذكاء الاصطناعي" },
    accounting: { en: "Accounting connection", ar: "اتصال المحاسبة" },
    shipping: { en: "Shipping connection", ar: "اتصال الشحن" }
  };

  var assistantSuggestions = [
    { en: "Which product made the most money last month?", ar: "أي منتج حقق أعلى مبيعات الشهر الماضي؟" },
    { en: "Why did sales go up this month?", ar: "ليه المبيعات زادت الشهر ده؟" },
    { en: "What are customers complaining about most?", ar: "بيشتكوا من إيه أكتر حاجة؟" },
    { en: "How fast do we reply at night?", ar: "بنرد بسرعة قد إيه بالليل؟" }
  ];

  var assistantAnswers = {
    default: {
      paras: {
        en: [
          "Sunscreen SPF 50 made the most money last month: EGP 382,000 across 191 units, which is 23% of your total sales.",
          "It also grew fastest — up 34% on June — and almost all of that growth came through WhatsApp rather than the store."
        ],
        ar: [
          "واقي الشمس SPF 50 حقق أعلى مبيعات الشهر الماضي: ٣٨٢٬٠٠٠ جنيه من ١٩١ قطعة، وهو ٢٣٪ من إجمالي مبيعاتك.",
          "وهو الأسرع نمواً كمان — بزيادة ٣٤٪ عن يونيو — ومعظم النمو ده جاء من واتساب مش من المتجر."
        ]
      },
      confidence: "high", basedOn: 1284,
      citations: [
        { doc: { en: "Price List 2026", ar: "قائمة الأسعار ٢٠٢٦" }, page: 4 },
        { doc: { en: "Product Catalogue — Skincare", ar: "كتالوج المنتجات — العناية بالبشرة" }, page: 11 }
      ]
    },
    refusal: {
      paras: { en: [], ar: [] },
      confidence: "insufficient", basedOn: 0, citations: [], refuse: true
    }
  };

  global.Demo = {
    today: DEMO_TODAY,
    dayOffset: dayOffset,
    series: series,
    slice: slice,
    sum: sum,
    mulberry32: mulberry32,
    orgs: orgs,
    user: user,
    metrics: { revenue: revenue, leads: leads, messages: messages, orders: orders, replyMin: replyMin },
    channels: channels,
    funnel: funnel,
    stages: stages,
    products: products,
    questions: questions,
    campaigns: campaigns,
    insights: insights,
    conversations: conversations,
    contacts: contacts,
    documents: documents,
    automations: automations,
    runLog: runLog,
    marketCategories: marketCategories,
    templates: templates,
    adObjectives: adObjectives,
    adPolicyRules: adPolicyRules,
    employees: employees,
    employeeActivity: employeeActivity,
    connectors: connectors,
    alerts: alerts,
    notifications: notifications,
    team: team,
    healthComponents: healthComponents,
    healthLabels: healthLabels,
    assistantSuggestions: assistantSuggestions,
    assistantAnswers: assistantAnswers
  };
})(window);
