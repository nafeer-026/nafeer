/**
 * Page-level copy for the home, hub, contact, service/case templates and 404 pages (EN + AR),
 * plus the WhatsApp number and Search Console token. Moved out of build_site.js unchanged so the
 * CMS import (scripts/admin/import-content.js) can read it. Functions take the item name.
 */
const WA = '601170066150';
const GSC = 'pHGw0vupvAE1qp4qhLAsADMRdPb1nyMQPj-5F0iyhZA';

const C = {
  en: {
    homeTitle: 'NAFEER DIGITAL | Bilingual Digital Marketing Agency, Malaysia',
    homeDesc: 'Malaysia-based digital marketing agency serving businesses worldwide in English and Arabic: websites, SEO, content, social media, paid campaigns and B2B leads.',
    v5Label: 'NAFEER DIGITAL · Digital agency', v5Where: 'Malaysia · Working worldwide',
    v5Title: ['Take Your Business to the Next Level', 'with Professional Digital Solutions, Innovative Technology, and Smart Marketing Strategies.'],
    v5Lead: 'We help growing businesses win more customers with digital marketing, automation and fast websites.',
    v5Cta: 'Free consultation on WhatsApp', v5Link: 'See our services', v5Note: 'Free, with no commitment.',
    v5Band: [['Digital Marketing', 'Social media, ads and content'], ['SEO', 'Be found on Google'], ['Automation', 'Workflows that save time'], ['Web Development', 'Fast, modern websites']],
    heroEyebrow: 'Digital marketing agency · Malaysia · Worldwide',
    heroTitle: ['Websites, search and campaigns that turn ', 'attention into enquiries', '.'],
    heroLead: 'NAFEER DIGITAL is a bilingual digital marketing agency based in Malaysia. We design websites, improve search visibility and run focused campaigns for businesses worldwide, in English and Arabic, so the right customers can find you, trust you and start a conversation.',
    heroTrust: ['Native English and Arabic', 'One team for web, search and campaigns', 'A clear four-step process', 'Real published client work'],
    heroTags: ['Search-ready structure', 'WhatsApp enquiry path', 'Mobile-first build'],
    servicesEyebrow: 'What we do', servicesTitle: 'Everything you need to be found, trusted and contacted',
    servicesIntro: 'Choose a single service or combine them into one plan. Every engagement starts with your goals, not a package.',
    whyEyebrow: 'Why NAFEER', whyTitle: 'A partner that is clear about what it does, and what it promises',
    whyIntro: 'We are a focused team, so you work directly with the people doing the work. These are the commitments we make on every project.',
    why: [
      { i: 'lang', t: 'Bilingual by design', d: 'We plan, write and build in English and Arabic, with proper right-to-left layouts, separate URLs and language-correct metadata, not machine translation.' },
      { i: 'compass', t: 'Strategy before tactics', d: 'We start with your customers and commercial goals, then choose the channels that serve them. If something is not worth doing, we say so.' },
      { i: 'eye', t: 'Transparent from day one', d: 'You see the plan, the work and the data. Reports are written in plain language, and accounts and assets stay in your name.' },
      { i: 'shield', t: 'Honest promises', d: 'No guaranteed rankings, no invented numbers and no fake reviews. We commit to careful work that follows platform guidelines and tell you what we see.' }
    ],
    workEyebrow: 'Selected work', workTitle: 'Published projects for TAKO',
    workIntro: 'Real pages, live today. We describe what we built and why. We publish performance results only when they have been measured and approved for publication.',
    processEyebrow: 'How we work', processTitle: 'A clear process from first message to measurable progress',
    process: [
      { t: 'Discover', d: 'A short conversation on WhatsApp or a call about your business, customers, markets and goals.' },
      { t: 'Plan', d: 'A written proposal with priorities, scope, timeline and cost, so you know exactly what you are agreeing to.' },
      { t: 'Build and launch', d: 'We design, write and build, share progress for your feedback and test everything before it goes live.' },
      { t: 'Measure and improve', d: 'We track the actions that matter, report in plain language and refine the work based on evidence.' }
    ],
    processCta: 'Start with step one',
    faqTitle: 'Questions businesses ask before working with us',
    faqs: [
      { q: 'What does NAFEER DIGITAL do?', a: 'NAFEER DIGITAL is a digital marketing agency that designs websites and landing pages, improves search visibility (SEO, technical and local SEO), creates content, manages social media and email marketing, runs paid campaigns such as Google Ads, generates B2B leads and sets up marketing analytics, in English and Arabic.' },
      { q: 'Where are you based, and do you work with businesses outside Malaysia?', a: 'We are based in Malaysia and work with businesses worldwide. Most collaboration happens online through WhatsApp, email and video calls, so location is rarely a barrier.' },
      { q: 'Can you create Arabic websites and content?', a: 'Yes. We create complete Arabic versions with right-to-left layouts, Arabic typography, their own URLs and metadata, written for Arabic-speaking audiences rather than translated word for word.' },
      { q: 'How much does a project cost?', a: 'It depends on the scope. After a short conversation about your goals, we send a written proposal with a clear price, so there are no surprises.' },
      { q: 'How do we get started?', a: 'Send us a message on WhatsApp at +60 11-7006 6150 or use the enquiry form. Tell us a little about your business and what you want to achieve, and we will reply personally.' }
    ],
    blogEyebrow: 'Insights', blogTitle: 'Practical guides on search, websites and growth', blogIntro: 'Clear, honest articles written for business owners and marketing teams.',
    contactEyebrow: 'Contact', contactTitle: 'Tell us about your business', contactLead: 'The quickest way to reach us is WhatsApp. Prefer to write? Use the form and choose WhatsApp or email.',
    servicesHubTitle: 'Digital Marketing Services | NAFEER DIGITAL',
    servicesHubDesc: 'Explore NAFEER DIGITAL services: website design, SEO, technical and local SEO, content, social media, email, PPC and Google Ads, B2B lead generation, strategy and analytics.',
    servicesHubH1: 'Digital marketing services, in English and Arabic', servicesHubLead: 'Thirteen services across search, content, web, campaigns and measurement. Use one, or let us combine them into a plan built around your goals.',
    servicesHubHelp: 'Not sure which service you need?', servicesHubHelpText: 'Describe your goal on WhatsApp and we will recommend where to start, even if that is a single fix.',
    blogHubTitle: 'Insights on SEO, Websites and Digital Growth | NAFEER DIGITAL',
    blogHubDesc: 'Practical, honest guides from NAFEER DIGITAL on SEO, websites, content, B2B lead generation, analytics and marketing strategy, in English and Arabic.',
    blogHubH1: 'Insights', blogHubLead: 'Practical guides on search, websites, content and growth, written in plain language, with sources where we rely on them.',
    filterLabel: 'Filter articles by topic', featured: 'Featured guide', exploreServices: 'Explore by service',
    workHubTitle: 'Our Work: Published Projects | NAFEER DIGITAL',
    workHubDesc: 'Published website and content projects by NAFEER DIGITAL for TAKO: a medical packaging buyer guide, an internship programme page and an export lead generation guide.',
    workHubH1: 'Our work', workHubLead: 'A closer look at published web and content projects, with the goal and the work explained plainly.',
    workNoteTitle: 'About results', workNote: 'These case studies describe the published pages and the work behind them. We have not published performance figures because none have been measured and approved for publication. Ask us on WhatsApp if you would like to know more.',
    caseGoal: 'The goal', caseDelivered: 'What we delivered', caseServices: 'Services involved', caseScreens: 'Page previews', caseDesktop: 'Desktop', caseMobile: 'Mobile', caseNext: 'Next project', caseLiveNote: 'Screenshots captured from the live page.',
    contactTitleMeta: 'Contact NAFEER DIGITAL | WhatsApp +60 11-7006 6150',
    contactDescMeta: 'Contact NAFEER DIGITAL on WhatsApp (+60 11-7006 6150) or email nafeerdigital@gmail.com, or send an enquiry form. We reply personally, in English or Arabic.',
    contactH1: 'Let’s talk about your project', contactNextTitle: 'What happens next',
    contactNext: ['We read your message and reply personally, usually on the same channel you used.', 'If it is a good fit, we arrange a short call or chat to understand your goals.', 'You receive a written proposal with scope, timeline and price.'],
    svcWhat: name => `What is ${name}?`, svcProblems: 'Problems we solve', svcDeliver: 'How we deliver', svcBenefits: 'What you gain', svcProcess: 'Our process', svcExample: 'Example from our work', svcExampleLink: 'Read the case study', svcHeroCta: 'Discuss this service',
    svcBandTitle: name => `Ready to talk about ${name}?`, svcBandText: 'Send a WhatsApp message with a line about your business. We will reply personally and suggest the next step.',
    notFoundTitle: 'Page not found | NAFEER DIGITAL', notFoundH1: 'We could not find that page', notFoundText: 'The link may be outdated or mistyped. Try one of these instead.'
  },
  ar: {
    homeTitle: 'نفير الرقمي | وكالة تسويق رقمي ثنائية اللغة في ماليزيا',
    homeDesc: 'وكالة تسويق رقمي مقرها ماليزيا تخدم الأنشطة حول العالم بالعربية والإنجليزية: تصميم المواقع، وتحسين البحث، والمحتوى، والحملات المدفوعة، وتوليد العملاء.',
    v5Label: 'نفير الرقمي · وكالة رقمية', v5Where: 'ماليزيا · نعمل حول العالم',
    v5Title: ['ارتقِ بعملك إلى المستوى التالي', 'بحلول رقمية احترافية، وتقنيات مبتكرة، واستراتيجيات تسويق ذكية.'],
    v5Lead: 'نساعد الأعمال الطموحة على كسب عملاء أكثر عبر التسويق الرقمي والأتمتة والمواقع السريعة.',
    v5Cta: 'استشارة مجانية عبر واتساب', v5Link: 'تعرّف على خدماتنا', v5Note: 'مجانية وبدون أي التزام.',
    v5Band: [['التسويق الرقمي', 'تواصل اجتماعي وإعلانات ومحتوى'], ['تحسين محركات البحث', 'الظهور في نتائج Google'], ['الأتمتة', 'أنظمة توفّر وقتك'], ['تطوير المواقع', 'مواقع سريعة وعصرية']],
    heroEyebrow: 'وكالة تسويق رقمي · ماليزيا · حول العالم',
    heroTitle: ['مواقع وبحث وحملات تحوّل ', 'الاهتمام إلى استفسارات', '.'],
    heroLead: 'نفير الرقمي وكالة تسويق رقمي ثنائية اللغة مقرها ماليزيا. نصمم المواقع، ونحسّن الظهور في محركات البحث، وننفذ حملات مركّزة للأنشطة التجارية حول العالم، بالعربية والإنجليزية، ليجدك العملاء المناسبون ويثقوا بك ويبدأوا الحديث معك.',
    heroTrust: ['عربية وإنجليزية بمستوى أصيل', 'فريق واحد للمواقع والبحث والحملات', 'طريقة عمل واضحة من أربع مراحل', 'أعمال حقيقية منشورة لعملائنا'],
    heroTags: ['بنية مهيأة للبحث', 'مسار استفسار عبر واتساب', 'بناء يبدأ بالهاتف'],
    servicesEyebrow: 'ماذا نقدم', servicesTitle: 'كل ما تحتاجه لتُكتشف وتُوثق ويُتواصل معك',
    servicesIntro: 'اختر خدمة واحدة أو اجمعها في خطة واحدة. كل تعاون يبدأ بأهدافك لا بباقة جاهزة.',
    whyEyebrow: 'لماذا نفير', whyTitle: 'شريك واضح فيما يقدمه وفيما يعد به',
    whyIntro: 'نحن فريق مركّز، لذا تتعامل مباشرة مع من ينفذون العمل. وهذه التزاماتنا في كل مشروع.',
    why: [
      { i: 'lang', t: 'ثنائية اللغة منذ البداية', d: 'نخطط ونكتب ونبني بالعربية والإنجليزية، باتجاه صحيح من اليمين إلى اليسار، وروابط مستقلة، وبيانات تعريفية سليمة لكل لغة، لا بترجمة آلية.' },
      { i: 'compass', t: 'الاستراتيجية قبل التنفيذ', d: 'نبدأ بعملائك وأهدافك التجارية، ثم نختار القنوات التي تخدمها. وإن كان أمر ما لا يستحق العناء، نقول ذلك بوضوح.' },
      { i: 'eye', t: 'شفافية من اليوم الأول', d: 'ترى الخطة والعمل والبيانات. تُكتب التقارير بلغة واضحة، وتبقى الحسابات والأصول باسمك.' },
      { i: 'shield', t: 'وعود صادقة', d: 'لا ضمانات للترتيب، ولا أرقام مختلقة، ولا تقييمات مزيفة. نلتزم بعمل دقيق يتبع إرشادات المنصات، ونخبرك بما نراه.' }
    ],
    workEyebrow: 'أعمال مختارة', workTitle: 'مشاريع منشورة لمجموعة TAKO',
    workIntro: 'صفحات حقيقية منشورة اليوم. نصف ما بنيناه ولماذا، ولا ننشر نتائج الأداء إلا بعد قياسها والموافقة على نشرها.',
    processEyebrow: 'طريقة عملنا', processTitle: 'مسار واضح من أول رسالة إلى تقدم قابل للقياس',
    process: [
      { t: 'الاستكشاف', d: 'محادثة قصيرة عبر واتساب أو مكالمة عن نشاطك وعملائك وأسواقك وأهدافك.' },
      { t: 'التخطيط', d: 'عرض مكتوب بالأولويات ونطاق العمل والجدول الزمني والتكلفة، لتعرف تماماً ما توافق عليه.' },
      { t: 'البناء والإطلاق', d: 'نصمم ونكتب ونبني، ونشاركك التقدم لأخذ ملاحظاتك، ونختبر كل شيء قبل النشر.' },
      { t: 'القياس والتحسين', d: 'نتتبع الإجراءات المهمة، ونقدّم تقارير واضحة، ونطوّر العمل بناءً على الأدلة.' }
    ],
    processCta: 'ابدأ بالخطوة الأولى',
    faqTitle: 'أسئلة يطرحها العملاء قبل العمل معنا',
    faqs: [
      { q: 'ماذا تقدم نفير الرقمي؟', a: 'نفير الرقمي وكالة تسويق رقمي تصمم المواقع وصفحات الهبوط، وتحسّن الظهور في محركات البحث بما في ذلك الجانب التقني والمحلي، وتنتج المحتوى، وتدير التسويق عبر وسائل التواصل والبريد الإلكتروني، وتنفذ الحملات المدفوعة مثل إعلانات جوجل، وتولّد العملاء المحتملين بين الشركات، وتعدّ تحليلات التسويق، بالعربية والإنجليزية.' },
      { q: 'أين مقركم، وهل تعملون مع أنشطة خارج ماليزيا؟', a: 'مقرنا ماليزيا ونعمل مع أنشطة تجارية حول العالم. يجري معظم التعاون عبر الإنترنت من خلال واتساب والبريد ومكالمات الفيديو، لذا نادراً ما يكون الموقع عائقاً.' },
      { q: 'هل تنشئون مواقع ومحتوى باللغة العربية؟', a: 'نعم. ننشئ نسخاً عربية كاملة باتجاه من اليمين إلى اليسار وخطوط عربية وروابط وبيانات تعريفية خاصة بها، مكتوبة للجمهور العربي لا مترجمة حرفياً.' },
      { q: 'كم تكلفة المشروع؟', a: 'تعتمد على نطاق العمل. بعد محادثة قصيرة عن أهدافك، نرسل عرضاً مكتوباً بسعر واضح دون مفاجآت.' },
      { q: 'كيف نبدأ؟', a: 'أرسل لنا رسالة عبر واتساب على الرقم ‎+60 11-7006 6150‎ أو استخدم نموذج الاستفسار. حدّثنا قليلاً عن نشاطك وما تريد تحقيقه، وسنرد بأنفسنا.' }
    ],
    blogEyebrow: 'المقالات', blogTitle: 'أدلة عملية عن البحث والمواقع والنمو', blogIntro: 'مقالات واضحة وصادقة لأصحاب الأعمال وفرق التسويق.',
    contactEyebrow: 'تواصل معنا', contactTitle: 'حدّثنا عن نشاطك', contactLead: 'أسرع طريقة للوصول إلينا هي واتساب. تفضّل الكتابة؟ استخدم النموذج واختر واتساب أو البريد الإلكتروني.',
    servicesHubTitle: 'خدمات التسويق الرقمي | نفير الرقمي',
    servicesHubDesc: 'خدمات نفير الرقمي: تصميم المواقع، وتحسين البحث، والمحتوى، والتواصل الاجتماعي، والبريد، والإعلانات المدفوعة، وتوليد العملاء، والاستراتيجية، والتحليلات.',
    servicesHubH1: 'خدمات التسويق الرقمي بالعربية والإنجليزية', servicesHubLead: 'ثلاث عشرة خدمة في البحث والمحتوى والمواقع والحملات والقياس. استخدم خدمة واحدة، أو دعنا نجمعها في خطة مبنية حول أهدافك.',
    servicesHubHelp: 'لست متأكداً من الخدمة التي تحتاجها؟', servicesHubHelpText: 'صِف هدفك عبر واتساب وسنقترح نقطة البداية، حتى لو كانت إصلاحاً واحداً.',
    blogHubTitle: 'مقالات عن تحسين البحث والمواقع والنمو الرقمي | نفير الرقمي',
    blogHubDesc: 'أدلة عملية وصادقة من نفير الرقمي عن تحسين محركات البحث والمواقع والمحتوى وتوليد العملاء والتحليلات واستراتيجية التسويق، بالعربية والإنجليزية.',
    blogHubH1: 'المقالات', blogHubLead: 'أدلة عملية عن البحث والمواقع والمحتوى والنمو، مكتوبة بلغة واضحة مع المصادر حيث نعتمد عليها.',
    filterLabel: 'تصفية المقالات حسب الموضوع', featured: 'دليل مميز', exploreServices: 'استكشف حسب الخدمة',
    workHubTitle: 'أعمالنا: مشاريع منشورة | نفير الرقمي',
    workHubDesc: 'مشاريع مواقع ومحتوى منشورة من نفير الرقمي لمجموعة TAKO: دليل لمشتري التغليف الطبي، وصفحة برنامج تدريب، ودليل لتوليد عملاء التصدير.',
    workHubH1: 'أعمالنا', workHubLead: 'نظرة أقرب على مشاريع منشورة في المواقع والمحتوى، مع شرح واضح للهدف والعمل.',
    workNoteTitle: 'عن النتائج', workNote: 'تصف هذه المشاريع الصفحات المنشورة والعمل الذي قامت عليه. لم ننشر أرقام أداء لأنه لم يتم قياسها والموافقة على نشرها. راسلنا عبر واتساب إن أردت معرفة المزيد.',
    caseGoal: 'الهدف', caseDelivered: 'ما قدّمناه', caseServices: 'الخدمات المستخدمة', caseScreens: 'لقطات من الصفحة', caseDesktop: 'الحاسوب', caseMobile: 'الهاتف', caseNext: 'المشروع التالي', caseLiveNote: 'لقطات ملتقطة من الصفحة المنشورة.',
    contactTitleMeta: 'تواصل مع نفير الرقمي | واتساب',
    contactDescMeta: 'تواصل مع نفير الرقمي عبر واتساب أو البريد الإلكتروني nafeerdigital@gmail.com، أو أرسل نموذج استفسار. نرد بأنفسنا بالعربية أو الإنجليزية.',
    contactH1: 'لنتحدث عن مشروعك', contactNextTitle: 'ماذا يحدث بعد ذلك',
    contactNext: ['نقرأ رسالتك ونرد بأنفسنا، غالباً عبر القناة نفسها التي استخدمتها.', 'إن كان التعاون مناسباً، نرتب مكالمة أو محادثة قصيرة لفهم أهدافك.', 'تتسلم عرضاً مكتوباً بنطاق العمل والجدول الزمني والسعر.'],
    svcWhat: name => `ما هي خدمة ${name}؟`, svcProblems: 'المشكلات التي نحلها', svcDeliver: 'كيف ننفذ', svcBenefits: 'ما الذي تكسبه', svcProcess: 'مراحل العمل', svcExample: 'مثال من أعمالنا', svcExampleLink: 'اقرأ تفاصيل المشروع', svcHeroCta: 'ناقش هذه الخدمة',
    svcBandTitle: name => `هل أنت مستعد للحديث عن ${name}؟`, svcBandText: 'أرسل رسالة عبر واتساب بسطر عن نشاطك، وسنرد بأنفسنا ونقترح الخطوة التالية.',
    notFoundTitle: 'الصفحة غير موجودة | نفير الرقمي', notFoundH1: 'لم نجد هذه الصفحة', notFoundText: 'قد يكون الرابط قديماً أو مكتوباً بشكل خاطئ. جرّب أحد هذه الروابط.'
  }
};

module.exports = { C, WA, GSC };
