/**
 * NAFEER DIGITAL — service catalogue (EN + AR).
 * Single source of truth for /en/services/* and /ar/services/*.
 * Rules: no invented statistics, no guarantees of rankings or revenue,
 * examples reference real TAKO projects only where they genuinely fit.
 */
module.exports = [
  {
    slug: 'seo',
    icon: 'search',
    group: 'search',
    work: 'tako-healthcare',
    articles: ['how-seo-helps-small-businesses', 'seo-fundamentals-growing-brands', 'common-seo-mistakes'],
    related: ['technical-seo', 'local-seo', 'content-marketing'],
    en: {
      name: 'Search Engine Optimisation (SEO)',
      short: 'Be found by people who are already searching for what you sell, with pages that answer their questions and lead to an enquiry.',
      metaTitle: 'SEO Services for Growing Businesses | NAFEER DIGITAL',
      metaDesc: 'SEO services from NAFEER DIGITAL: keyword and intent research, on-page optimisation, content planning and technical fixes, in English and Arabic.',
      what: [
        'Search engine optimisation is the work of making your website easier for search engines to understand and more useful for the people who land on it. Done properly, it connects the questions your customers type into Google with pages that answer them clearly and make the next step obvious.',
        'We treat SEO as a business project, not a checklist. We start with the services that matter most to you, find out how buyers search for them, and then improve or create the pages that should be found for those searches.'
      ],
      problems: [
        'Your website exists, but it rarely appears when customers search for the services you offer.',
        'Enquiries depend almost entirely on referrals or paid ads, and stop when the budget stops.',
        'Pages were written for your team, not for the words and questions customers actually use.',
        'You are not sure which pages search engines can see, or why competitors appear above you.'
      ],
      deliver: [
        { t: 'Search and competitor review', d: 'We look at how your site currently appears, which pages are indexed, and what competing pages offer that yours do not.' },
        { t: 'Keyword and intent mapping', d: 'We group real search terms by what the searcher wants, then assign each group to one page so pages stop competing with each other.' },
        { t: 'On-page improvements', d: 'Titles, meta descriptions, headings, internal links, image alt text and calls to action, rewritten around the customer’s question.' },
        { t: 'Content plan', d: 'A prioritised list of pages and guides worth creating, with briefs your team or ours can write from.' },
        { t: 'Plain-language reporting', d: 'Regular notes on what changed, what Google Search Console shows, and what we recommend next.' }
      ],
      benefits: [
        { t: 'Enquiries that keep arriving', d: 'Well-ranked pages can keep attracting visitors without paying for each click, although visibility still needs maintenance.' },
        { t: 'Clearer pages for everyone', d: 'The same clarity that helps search engines also helps visitors decide faster.' },
        { t: 'Decisions based on evidence', d: 'You see which searches and pages bring qualified visitors, so effort goes where it is worth it.' },
        { t: 'Reach in two languages', d: 'We can plan English and Arabic pages properly, rather than relying on machine translation.' }
      ],
      process: [
        { t: 'Discover', d: 'A short call about your services, customers, markets and goals, plus access to Search Console if you have it.' },
        { t: 'Audit and plan', d: 'We review the site and agree a prioritised plan: the pages to fix first and the pages to create.' },
        { t: 'Implement', d: 'We make the changes, or hand clear instructions to your developer, and publish new content.' },
        { t: 'Review and refine', d: 'We check the data, report in plain language and adjust the plan as evidence comes in.' }
      ],
      exampleNote: 'A structured guide for medical packaging buyers, with clear sections, FAQs and a quotation path, built so the page answers the questions buyers search for.',
      faqs: [
        { q: 'How long does SEO take to show results?', a: 'It depends on your site, your market and how much needs fixing. Technical and on-page fixes can be reflected once pages are recrawled, while new content usually takes longer to earn visibility. We set expectations after the audit rather than promising a date.' },
        { q: 'Can you guarantee first place on Google?', a: 'No. Nobody outside Google controls rankings, and Google itself warns against anyone who guarantees them. What we can commit to is careful, transparent work that follows Google’s published guidelines.' },
        { q: 'Do you offer SEO in Arabic?', a: 'Yes. We plan and write Arabic pages for Arabic-speaking searchers, with their own URLs, titles and language tags, rather than translating English pages word for word.' },
        { q: 'What do you need from us to start?', a: 'A list of your main services and markets, access to Google Search Console if it is set up, and someone who can answer questions about your customers.' }
      ]
    },
    ar: {
      name: 'تحسين محركات البحث (SEO)',
      short: 'اظهر أمام الأشخاص الذين يبحثون بالفعل عمّا تقدّمه، عبر صفحات تجيب عن أسئلتهم وتقودهم إلى التواصل معك.',
      metaTitle: 'خدمات تحسين محركات البحث للشركات النامية | نفير الرقمي',
      metaDesc: 'خدمات تحسين محركات البحث من نفير الرقمي: دراسة الكلمات المفتاحية ونية البحث، وتحسين الصفحات، وتخطيط المحتوى، والإصلاحات التقنية بالعربية والإنجليزية.',
      what: [
        'تحسين محركات البحث هو العمل الذي يجعل موقعك أسهل فهماً لمحركات البحث وأكثر فائدة لمن يصل إليه. وعندما يُنفّذ بشكل صحيح، يربط الأسئلة التي يكتبها عملاؤك في جوجل بصفحات تجيب عنها بوضوح وتوضّح لهم الخطوة التالية.',
        'نتعامل مع تحسين البحث كمشروع تجاري لا كقائمة مهام. نبدأ بالخدمات الأهم لك، ونفهم كيف يبحث المشترون عنها، ثم نحسّن الصفحات المناسبة أو ننشئها لتظهر في تلك العمليات البحثية.'
      ],
      problems: [
        'لديك موقع، لكنه نادراً ما يظهر عندما يبحث العملاء عن الخدمات التي تقدّمها.',
        'تعتمد الاستفسارات بالكامل تقريباً على التوصيات أو الإعلانات المدفوعة، وتتوقف بتوقف الميزانية.',
        'كُتبت الصفحات بلغة فريقك الداخلية، لا بالكلمات والأسئلة التي يستخدمها العملاء فعلاً.',
        'لا تعرف أي صفحاتك تراها محركات البحث، ولا سبب ظهور المنافسين قبلك.'
      ],
      deliver: [
        { t: 'مراجعة البحث والمنافسين', d: 'نراجع طريقة ظهور موقعك حالياً، والصفحات المفهرسة، وما تقدّمه صفحات المنافسين ولا تقدّمه صفحاتك.' },
        { t: 'ربط الكلمات المفتاحية بنية البحث', d: 'نجمع عبارات البحث الحقيقية حسب ما يريده الباحث، ونخصّص لكل مجموعة صفحة واحدة حتى لا تتنافس صفحاتك فيما بينها.' },
        { t: 'تحسين الصفحات', d: 'العناوين والأوصاف التعريفية والعناوين الفرعية والروابط الداخلية والنص البديل للصور ودعوات التواصل، مكتوبة حول سؤال العميل.' },
        { t: 'خطة محتوى', d: 'قائمة مرتّبة بالأولوية للصفحات والأدلة التي تستحق الإنشاء، مع موجز واضح يكتب منه فريقك أو فريقنا.' },
        { t: 'تقارير بلغة واضحة', d: 'ملاحظات دورية عمّا تغيّر، وما تُظهره أداة Search Console، وما نوصي به بعد ذلك.' }
      ],
      benefits: [
        { t: 'استفسارات مستمرة', d: 'يمكن للصفحات التي تظهر جيداً أن تواصل جذب الزوار دون دفع مقابل كل نقرة، مع حاجتها إلى متابعة دورية.' },
        { t: 'صفحات أوضح للجميع', d: 'الوضوح الذي يساعد محركات البحث يساعد الزائر أيضاً على اتخاذ قراره بسرعة.' },
        { t: 'قرارات مبنية على البيانات', d: 'ترى أي عمليات البحث والصفحات تجلب زواراً مناسبين، فيذهب الجهد إلى حيث يستحق.' },
        { t: 'حضور بلغتين', d: 'نخطط للصفحات العربية والإنجليزية بشكل سليم بدلاً من الاعتماد على الترجمة الآلية.' }
      ],
      process: [
        { t: 'الاستكشاف', d: 'مكالمة قصيرة عن خدماتك وعملائك وأسواقك وأهدافك، مع صلاحية الاطلاع على Search Console إن وُجدت.' },
        { t: 'التدقيق والتخطيط', d: 'نراجع الموقع ونتفق على خطة مرتّبة: الصفحات التي تُصلح أولاً والصفحات التي تُنشأ.' },
        { t: 'التنفيذ', d: 'ننفّذ التعديلات بأنفسنا أو نسلّم مطوّرك تعليمات واضحة، وننشر المحتوى الجديد.' },
        { t: 'المراجعة والتطوير', d: 'نراجع البيانات ونرفع تقارير مفهومة ونعدّل الخطة كلما ظهرت معطيات جديدة.' }
      ],
      exampleNote: 'دليل منظّم لمشتري مستلزمات التغليف الطبي، بأقسام واضحة وأسئلة شائعة ومسار لطلب عرض سعر، صُمّم ليجيب عن الأسئلة التي يبحث عنها المشترون.',
      faqs: [
        { q: 'متى تظهر نتائج تحسين محركات البحث؟', a: 'يعتمد ذلك على موقعك وسوقك وحجم ما يحتاج إلى إصلاح. قد تنعكس الإصلاحات التقنية وتحسينات الصفحات بعد إعادة زحف محركات البحث إليها، بينما يحتاج المحتوى الجديد عادةً وقتاً أطول. نحدد التوقعات بعد التدقيق بدلاً من الوعد بموعد.' },
        { q: 'هل تضمنون المركز الأول في جوجل؟', a: 'لا. لا أحد خارج جوجل يتحكم في الترتيب، وجوجل نفسها تحذّر ممن يضمنه. ما نلتزم به هو عمل دقيق وشفاف يتبع إرشادات جوجل المنشورة.' },
        { q: 'هل تقدّمون تحسين البحث باللغة العربية؟', a: 'نعم. نخطط ونكتب صفحات عربية للباحثين بالعربية، لكل منها رابطها وعنوانها ووسوم لغتها، بدلاً من ترجمة الصفحات الإنجليزية حرفياً.' },
        { q: 'ماذا تحتاجون منا للبدء؟', a: 'قائمة بخدماتك وأسواقك الرئيسية، وصلاحية الاطلاع على Search Console إن كانت مفعّلة، وشخص يستطيع الإجابة عن أسئلة تخص عملاءك.' }
      ]
    }
  },
  {
    slug: 'technical-seo',
    icon: 'gauge',
    group: 'search',
    work: null,
    articles: ['common-seo-mistakes', 'seo-fundamentals-growing-brands', 'attract-international-customers'],
    related: ['seo', 'website-design-development', 'marketing-analytics'],
    en: {
      name: 'Technical SEO',
      short: 'Fix the hidden issues that stop search engines from crawling, understanding and showing your pages, and make the site faster for visitors.',
      metaTitle: 'Technical SEO Audits and Fixes | NAFEER DIGITAL',
      metaDesc: 'Technical SEO from NAFEER DIGITAL: crawl and indexing checks, site speed and Core Web Vitals, structured data, canonical tags and hreflang for multilingual sites.',
      what: [
        'Technical SEO looks at the foundations underneath your content: whether search engines can reach your pages, which version of each page they treat as the main one, how fast the pages load on a phone, and whether your structured data is valid.',
        'These issues are invisible to most visitors but can quietly undo good content. We find them, explain them in plain language and fix them, or brief your developer with exactly what to change.'
      ],
      problems: [
        'Important pages are missing from Google, or old and duplicate pages appear instead.',
        'The site feels slow on mobile, and visitors leave before it finishes loading.',
        'English and Arabic versions compete with each other or show to the wrong audience.',
        'A redesign or migration is coming and you are worried about losing existing visibility.'
      ],
      deliver: [
        { t: 'Crawl and index audit', d: 'We crawl the site the way a search engine does and compare it with what Search Console reports as indexed.' },
        { t: 'Speed and Core Web Vitals', d: 'We identify what slows key templates down, such as oversized images, render-blocking files and layout shifts, and prioritise fixes.' },
        { t: 'Canonicals, redirects and sitemaps', d: 'Clean signals about which URL is the main one, with redirects for moved pages and an accurate XML sitemap.' },
        { t: 'Structured data', d: 'Valid schema for your organisation, services, articles, FAQs and breadcrumbs where they genuinely apply.' },
        { t: 'Multilingual setup', d: 'Separate URLs, hreflang annotations and language-correct metadata for English and Arabic pages.' }
      ],
      benefits: [
        { t: 'Content that can be found', d: 'Good pages stop being held back by problems search engines trip over.' },
        { t: 'A faster experience', d: 'Lighter, steadier pages are easier to use, especially on mobile connections.' },
        { t: 'Safer redesigns', d: 'Redirect mapping and pre-launch checks protect the visibility you already have.' },
        { t: 'A clear fix list', d: 'Issues are ranked by impact and effort, so your developer knows what to do first.' }
      ],
      process: [
        { t: 'Access and crawl', d: 'We crawl the site and review Search Console, analytics and hosting details where available.' },
        { t: 'Diagnose', d: 'We separate real problems from noise and estimate the impact and effort of each fix.' },
        { t: 'Fix or brief', d: 'We implement fixes directly or write developer-ready tickets with examples.' },
        { t: 'Verify', d: 'We re-test after release and confirm the changes in Search Console over the following weeks.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'What is the difference between SEO and technical SEO?', a: 'SEO covers everything that affects how your site appears in search, including content and links. Technical SEO is the part that deals with crawling, indexing, speed, structured data and site architecture.' },
        { q: 'Do I need technical SEO if my site is small?', a: 'Small sites usually need less of it, but a single wrong setting, such as an accidental noindex tag or a broken redirect, can hide important pages. A one-off audit is often enough.' },
        { q: 'Can you work with our existing developer?', a: 'Yes. We often write the findings as developer tickets and review the changes before they go live.' },
        { q: 'What are Core Web Vitals?', a: 'They are Google’s measures of real-world loading speed, responsiveness and visual stability. Google documents them publicly in Search Central, and we use them to prioritise speed work.' }
      ]
    },
    ar: {
      name: 'تحسين محركات البحث التقني',
      short: 'أصلح المشكلات الخفية التي تمنع محركات البحث من الوصول إلى صفحاتك وفهمها وعرضها، واجعل الموقع أسرع لزوارك.',
      metaTitle: 'تدقيق وإصلاح تحسين البحث التقني | نفير الرقمي',
      metaDesc: 'تحسين البحث التقني من نفير الرقمي: فحص الزحف والفهرسة، وسرعة الموقع ومؤشرات أداء الويب الأساسية، والبيانات المنظمة، والروابط الأساسية، وإعداد المواقع متعددة اللغات.',
      what: [
        'يركّز تحسين البحث التقني على الأساس الذي يقوم عليه المحتوى: هل تستطيع محركات البحث الوصول إلى صفحاتك، وأي نسخة من كل صفحة تعتبرها الأساسية، وما سرعة تحميل الصفحات على الهاتف، وهل البيانات المنظمة سليمة.',
        'هذه المشكلات لا يراها معظم الزوار، لكنها قد تُضعف المحتوى الجيد بصمت. نكتشفها ونشرحها بلغة واضحة ونصلحها، أو نزوّد مطوّرك بما يجب تغييره تحديداً.'
      ],
      problems: [
        'صفحات مهمة غائبة عن جوجل، أو تظهر بدلاً منها صفحات قديمة أو مكررة.',
        'الموقع بطيء على الهاتف، ويغادر الزوار قبل اكتمال التحميل.',
        'النسختان العربية والإنجليزية تتنافسان أو تظهران للجمهور الخطأ.',
        'لديك إعادة تصميم أو نقل للموقع قريباً وتخشى فقدان ظهورك الحالي.'
      ],
      deliver: [
        { t: 'تدقيق الزحف والفهرسة', d: 'نزحف إلى الموقع كما يفعل محرك البحث، ونقارن النتيجة بما تعرضه أداة Search Console من صفحات مفهرسة.' },
        { t: 'السرعة ومؤشرات أداء الويب', d: 'نحدد ما يبطئ القوالب الأساسية، مثل الصور الكبيرة والملفات التي تعطّل العرض وتحرّك العناصر، ونرتّب الإصلاحات حسب الأولوية.' },
        { t: 'الروابط الأساسية وإعادة التوجيه وخريطة الموقع', d: 'إشارات واضحة إلى الرابط الأساسي لكل صفحة، مع إعادة توجيه للصفحات المنقولة وخريطة موقع دقيقة.' },
        { t: 'البيانات المنظمة', d: 'ترميز سليم لمؤسستك وخدماتك ومقالاتك وأسئلتك الشائعة ومسارات التنقل، حيث ينطبق ذلك فعلاً.' },
        { t: 'إعداد تعدد اللغات', d: 'روابط مستقلة ووسوم لغة صحيحة وبيانات تعريفية مناسبة لكل من الصفحات العربية والإنجليزية.' }
      ],
      benefits: [
        { t: 'محتوى يمكن العثور عليه', d: 'لا تبقى الصفحات الجيدة رهينة مشكلات تتعثر بها محركات البحث.' },
        { t: 'تجربة أسرع', d: 'الصفحات الأخف والأكثر ثباتاً أسهل استخداماً، خاصة على شبكات الهاتف.' },
        { t: 'إعادة تصميم أكثر أماناً', d: 'خرائط إعادة التوجيه والفحوصات قبل الإطلاق تحمي الظهور الذي تملكه بالفعل.' },
        { t: 'قائمة إصلاحات واضحة', d: 'ترتيب المشكلات حسب الأثر والجهد، ليعرف مطوّرك من أين يبدأ.' }
      ],
      process: [
        { t: 'الوصول والزحف', d: 'نزحف إلى الموقع ونراجع Search Console وأدوات التحليل وتفاصيل الاستضافة عند توفرها.' },
        { t: 'التشخيص', d: 'نفصل المشكلات الحقيقية عن الضجيج، ونقدّر أثر كل إصلاح والجهد اللازم له.' },
        { t: 'الإصلاح أو التوجيه', d: 'ننفّذ الإصلاحات مباشرة أو نكتب مهام جاهزة للمطوّر مع أمثلة.' },
        { t: 'التحقق', d: 'نختبر من جديد بعد النشر ونتأكد من انعكاس التعديلات في Search Console خلال الأسابيع التالية.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'ما الفرق بين تحسين البحث وتحسين البحث التقني؟', a: 'يشمل تحسين البحث كل ما يؤثر في ظهور موقعك، بما في ذلك المحتوى والروابط. أما الجانب التقني فيتعلق بالزحف والفهرسة والسرعة والبيانات المنظمة وبنية الموقع.' },
        { q: 'هل يحتاج موقعي الصغير إلى تحسين تقني؟', a: 'تحتاج المواقع الصغيرة عادةً إلى قدر أقل منه، لكن إعداداً واحداً خاطئاً، كوسم يمنع الفهرسة أو إعادة توجيه معطّلة، قد يُخفي صفحات مهمة. غالباً يكفي تدقيق لمرة واحدة.' },
        { q: 'هل يمكنكم العمل مع مطوّرنا الحالي؟', a: 'نعم. كثيراً ما نكتب النتائج على شكل مهام للمطوّر ونراجع التعديلات قبل نشرها.' },
        { q: 'ما مؤشرات أداء الويب الأساسية؟', a: 'هي مقاييس جوجل لسرعة التحميل وسرعة الاستجابة وثبات العرض في الاستخدام الفعلي. تنشرها جوجل في وثائقها الرسمية لمطوري البحث، ونستخدمها لترتيب أولويات تحسين السرعة.' }
      ]
    }
  },
  {
    slug: 'local-seo',
    icon: 'pin',
    group: 'search',
    work: null,
    articles: ['how-seo-helps-small-businesses', 'marketing-strategies-malaysian-businesses'],
    related: ['seo', 'content-marketing', 'website-design-development'],
    en: {
      name: 'Local SEO',
      short: 'Help nearby customers find you on Google Search and Maps, trust what they see and contact you in one tap.',
      metaTitle: 'Local SEO and Google Business Profile Help | NAFEER DIGITAL',
      metaDesc: 'Local SEO from NAFEER DIGITAL: Google Business Profile setup and upkeep, consistent business details, location pages and review practices for businesses serving local areas.',
      what: [
        'Local SEO is about appearing when people search for a service near them, such as a clinic, a workshop or a supplier in their city. It combines your Google Business Profile, consistent business details across the web and pages on your site that speak to each area you serve.',
        'Google says local results are based mainly on relevance, distance and popularity. We cannot change distance, but we can make your information complete and accurate and give people good reasons to choose you.'
      ],
      problems: [
        'Your business does not appear in the map results for searches in your own area.',
        'Your address, phone number or opening hours differ between Google, directories and your website.',
        'You serve several areas but have one generic contact page.',
        'Reviews arrive rarely and are not answered.'
      ],
      deliver: [
        { t: 'Google Business Profile', d: 'Setup or clean-up of categories, services, hours, photos and descriptions, following Google’s guidelines.' },
        { t: 'Consistent business details', d: 'We check that your name, address and phone number match across your site and the directories that matter in your market.' },
        { t: 'Location and service-area pages', d: 'Genuinely useful pages for the areas you serve, not near-duplicate pages with the city name swapped.' },
        { t: 'Review practices', d: 'A simple, policy-compliant way to ask happy customers for reviews and to reply to every review.' },
        { t: 'Local tracking', d: 'Calls, direction requests and WhatsApp taps from your profile and site, where the platforms report them.' }
      ],
      benefits: [
        { t: 'Visible where it counts', d: 'Better chances of appearing for searches made near your location.' },
        { t: 'More trust at first glance', d: 'Accurate details, recent photos and answered reviews make a business look cared for.' },
        { t: 'Shorter path to contact', d: 'Call, directions and WhatsApp are one tap away on mobile.' },
        { t: 'Clear local picture', d: 'You can see which actions people take from your profile.' }
      ],
      process: [
        { t: 'Check', d: 'We review your profile, local listings and the searches you want to appear for.' },
        { t: 'Correct', d: 'We fix inconsistent details and complete missing profile information.' },
        { t: 'Build', d: 'We create or improve location pages and set up a review routine.' },
        { t: 'Maintain', d: 'We keep posts, photos and details current and review profile insights.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'Do I need a physical address for local SEO?', a: 'You need a real location or a real service area. Google Business Profile supports businesses that visit customers, and you can hide your address if customers do not come to you.' },
        { q: 'Can you buy or write reviews for us?', a: 'No. Fake or incentivised reviews break platform policies and can get a profile restricted. We help you ask real customers in a compliant way.' },
        { q: 'How many location pages should we have?', a: 'One for each area where you genuinely operate and have something specific to say. Thin, copied pages tend to do more harm than good.' },
        { q: 'Is local SEO only for shops and restaurants?', a: 'No. Clinics, professional firms, trade suppliers and service businesses can all benefit when customers search with a place in mind.' }
      ]
    },
    ar: {
      name: 'تحسين البحث المحلي',
      short: 'ساعد العملاء القريبين على إيجادك في بحث جوجل وخرائطه، والثقة بما يرونه، والتواصل معك بلمسة واحدة.',
      metaTitle: 'تحسين البحث المحلي وملف النشاط التجاري على جوجل | نفير الرقمي',
      metaDesc: 'تحسين البحث المحلي من نفير الرقمي: إعداد ملف النشاط التجاري على جوجل ومتابعته، وتوحيد بيانات النشاط، وصفحات المناطق، وممارسات التقييمات للشركات التي تخدم مناطق محددة.',
      what: [
        'يهدف تحسين البحث المحلي إلى ظهورك عندما يبحث الناس عن خدمة قريبة منهم، مثل عيادة أو ورشة أو مورّد في مدينتهم. ويجمع بين ملف نشاطك التجاري على جوجل، وتوحيد بيانات نشاطك عبر الإنترنت، وصفحات في موقعك تخاطب كل منطقة تخدمها.',
        'تذكر جوجل أن النتائج المحلية تعتمد أساساً على الصلة والمسافة والشهرة. لا يمكننا تغيير المسافة، لكن يمكننا جعل معلوماتك كاملة ودقيقة، ومنح الناس أسباباً جيدة لاختيارك.'
      ],
      problems: [
        'لا يظهر نشاطك في نتائج الخرائط عند البحث في منطقتك نفسها.',
        'يختلف عنوانك أو رقم هاتفك أو ساعات عملك بين جوجل والأدلة وموقعك.',
        'تخدم عدة مناطق لكن لديك صفحة تواصل واحدة عامة.',
        'التقييمات قليلة ولا يُرد عليها.'
      ],
      deliver: [
        { t: 'ملف النشاط التجاري على جوجل', d: 'إعداد أو ترتيب الفئات والخدمات وساعات العمل والصور والأوصاف وفق إرشادات جوجل.' },
        { t: 'توحيد بيانات النشاط', d: 'نتحقق من تطابق الاسم والعنوان ورقم الهاتف بين موقعك والأدلة المهمة في سوقك.' },
        { t: 'صفحات المناطق والخدمات', d: 'صفحات مفيدة فعلاً للمناطق التي تخدمها، لا صفحات متشابهة يتغير فيها اسم المدينة فقط.' },
        { t: 'ممارسات التقييمات', d: 'طريقة بسيطة ومتوافقة مع السياسات لطلب التقييمات من العملاء الراضين والرد على كل تقييم.' },
        { t: 'متابعة محلية', d: 'الاتصالات وطلبات الاتجاهات ونقرات واتساب من ملفك وموقعك، بحسب ما توفره المنصات من بيانات.' }
      ],
      benefits: [
        { t: 'ظهور في المكان المناسب', d: 'فرص أفضل للظهور في عمليات البحث القريبة من موقعك.' },
        { t: 'ثقة من النظرة الأولى', d: 'البيانات الدقيقة والصور الحديثة والتقييمات المُجاب عنها تعكس نشاطاً يهتم بعملائه.' },
        { t: 'طريق أقصر للتواصل', d: 'الاتصال والاتجاهات وواتساب على بُعد لمسة واحدة من الهاتف.' },
        { t: 'صورة محلية واضحة', d: 'ترى الإجراءات التي يتخذها الناس من ملفك.' }
      ],
      process: [
        { t: 'الفحص', d: 'نراجع ملفك وقوائمك المحلية وعمليات البحث التي تريد الظهور فيها.' },
        { t: 'التصحيح', d: 'نصحح البيانات غير المتطابقة ونستكمل المعلومات الناقصة في الملف.' },
        { t: 'البناء', d: 'ننشئ صفحات المناطق أو نحسّنها، ونضع روتيناً لطلب التقييمات.' },
        { t: 'المتابعة', d: 'نحافظ على تحديث المنشورات والصور والبيانات، ونراجع إحصاءات الملف.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'هل أحتاج إلى عنوان فعلي لتحسين البحث المحلي؟', a: 'تحتاج إلى موقع حقيقي أو منطقة خدمة حقيقية. يدعم ملف النشاط التجاري على جوجل الأنشطة التي تزور عملاءها، ويمكنك إخفاء عنوانك إن لم يكن العملاء يأتون إليك.' },
        { q: 'هل يمكنكم شراء تقييمات أو كتابتها لنا؟', a: 'لا. التقييمات المزيفة أو المدفوعة تخالف سياسات المنصات وقد تؤدي إلى تقييد الملف. نساعدك على طلبها من عملاء حقيقيين بطريقة متوافقة.' },
        { q: 'كم صفحة منطقة نحتاج؟', a: 'صفحة لكل منطقة تعمل فيها فعلاً ولديك ما تقوله عنها تحديداً. الصفحات الضعيفة المنسوخة تضر غالباً أكثر مما تنفع.' },
        { q: 'هل البحث المحلي للمتاجر والمطاعم فقط؟', a: 'لا. تستفيد منه العيادات والمكاتب المهنية وموردو القطاعات وشركات الخدمات عندما يبحث العملاء وفي ذهنهم مكان محدد.' }
      ]
    }
  },
  {
    slug: 'content-marketing',
    icon: 'pen',
    group: 'content',
    work: 'tako-healthcare',
    articles: ['build-strong-online-presence', 'seo-fundamentals-growing-brands', 'generate-high-quality-b2b-leads'],
    related: ['seo', 'social-media-marketing', 'email-marketing'],
    en: {
      name: 'Content Marketing',
      short: 'Useful articles, guides and service pages that answer real buyer questions, build trust and move readers towards an enquiry.',
      metaTitle: 'Content Marketing and Editorial Strategy | NAFEER DIGITAL',
      metaDesc: 'Content marketing from NAFEER DIGITAL: editorial strategy, service pages, buyer guides and articles in English and Arabic, written for real customer questions.',
      what: [
        'Content marketing means publishing information your customers genuinely need, such as answers, comparisons, guides and explanations, so they find you while researching and trust you when they are ready to decide.',
        'We plan content around the questions your sales team hears every week, write it in clear English or native-quality Arabic, and connect every piece to a relevant service and a next step.'
      ],
      problems: [
        'Your blog is irregular, and posts do not connect to anything you sell.',
        'Your team knows the subject deeply but has no time to write.',
        'Service pages describe features but not the customer’s problem or decision.',
        'Content exists in one language only, so part of your market cannot read it.'
      ],
      deliver: [
        { t: 'Editorial strategy', d: 'Topics chosen from customer questions, sales conversations and search demand, grouped around your core services.' },
        { t: 'Service and landing pages', d: 'Pages that explain the problem, the solution, the process and the next step in the customer’s language.' },
        { t: 'Guides and articles', d: 'In-depth pieces with clear structure, FAQs and internal links, based on your expertise rather than generic filler.' },
        { t: 'Bilingual content', d: 'English and Arabic versions written for each audience, not mechanically translated.' },
        { t: 'Content refreshes', d: 'Updating older posts that are outdated, thin or overlapping instead of always writing new ones.' }
      ],
      benefits: [
        { t: 'Trust before the first call', d: 'Prospects arrive already understanding how you work.' },
        { t: 'Support for search visibility', d: 'Helpful, well-structured content gives search engines more to show for relevant queries.' },
        { t: 'Reusable sales material', d: 'Good guides can be shared by your team in emails and WhatsApp conversations.' },
        { t: 'A consistent voice', d: 'One clear tone across pages, posts and campaigns.' }
      ],
      process: [
        { t: 'Listen', d: 'We interview your team and review the questions customers ask most.' },
        { t: 'Plan', d: 'We agree a content calendar with priorities and the service each piece supports.' },
        { t: 'Create', d: 'We write, edit and format each piece and send it to you for a fact check.' },
        { t: 'Publish and improve', d: 'We publish, link and update content as we learn what readers use.' }
      ],
      exampleNote: 'A buyer guide that organises product information, sector-specific sections and FAQs into a single, readable page with a clear route to request a quotation.',
      faqs: [
        { q: 'Who writes the content?', a: 'We do, working from interviews and material your team provides. You review every piece for accuracy before it is published.' },
        { q: 'Do you use AI to write articles?', a: 'We may use tools to help with research or outlines, but every published piece is written, edited and fact-checked by people, and it is based on your real expertise.' },
        { q: 'How often should we publish?', a: 'As often as you can maintain quality. A few strong, well-linked pieces usually help more than frequent thin posts.' },
        { q: 'Can you write in both English and Arabic?', a: 'Yes. We create each language version for its own readers, keeping the meaning consistent while adapting examples and phrasing.' }
      ]
    },
    ar: {
      name: 'تسويق المحتوى',
      short: 'مقالات وأدلة وصفحات خدمات مفيدة تجيب عن أسئلة المشترين الحقيقية، وتبني الثقة، وتقود القارئ نحو التواصل.',
      metaTitle: 'تسويق المحتوى والاستراتيجية التحريرية | نفير الرقمي',
      metaDesc: 'تسويق المحتوى من نفير الرقمي: استراتيجية تحريرية، وصفحات خدمات، وأدلة للمشترين، ومقالات بالعربية والإنجليزية مكتوبة حول أسئلة العملاء الفعلية.',
      what: [
        'تسويق المحتوى يعني نشر معلومات يحتاجها عملاؤك فعلاً، كالإجابات والمقارنات والأدلة والشروحات، ليجدوك أثناء بحثهم ويثقوا بك عندما يصبحون جاهزين للقرار.',
        'نخطط المحتوى حول الأسئلة التي يسمعها فريق مبيعاتك كل أسبوع، ونكتبه بعربية سليمة أو إنجليزية واضحة، ونربط كل مادة بخدمة مناسبة وخطوة تالية.'
      ],
      problems: [
        'مدونتك غير منتظمة، والمقالات لا ترتبط بأي شيء تبيعه.',
        'فريقك يعرف المجال بعمق لكنه لا يجد وقتاً للكتابة.',
        'صفحات الخدمات تصف المزايا لا مشكلة العميل أو قراره.',
        'المحتوى بلغة واحدة فقط، فلا يستطيع جزء من سوقك قراءته.'
      ],
      deliver: [
        { t: 'استراتيجية تحريرية', d: 'موضوعات مختارة من أسئلة العملاء ومحادثات المبيعات والطلب في البحث، ومجمّعة حول خدماتك الأساسية.' },
        { t: 'صفحات الخدمات والهبوط', d: 'صفحات تشرح المشكلة والحل وطريقة العمل والخطوة التالية بلغة العميل.' },
        { t: 'أدلة ومقالات', d: 'مواد معمّقة ببنية واضحة وأسئلة شائعة وروابط داخلية، قائمة على خبرتك لا على حشو عام.' },
        { t: 'محتوى بلغتين', d: 'نسخ عربية وإنجليزية مكتوبة لكل جمهور، لا مترجمة آلياً.' },
        { t: 'تحديث المحتوى', d: 'تحديث المقالات القديمة أو الضعيفة أو المتداخلة بدلاً من الكتابة الجديدة دائماً.' }
      ],
      benefits: [
        { t: 'ثقة قبل أول مكالمة', d: 'يصل العميل المحتمل وهو يفهم طريقة عملك.' },
        { t: 'دعم الظهور في البحث', d: 'المحتوى المفيد جيد البنية يمنح محركات البحث ما تعرضه في عمليات البحث ذات الصلة.' },
        { t: 'مواد بيع قابلة للمشاركة', d: 'يستطيع فريقك مشاركة الأدلة الجيدة في الرسائل ومحادثات واتساب.' },
        { t: 'صوت موحّد', d: 'نبرة واضحة واحدة عبر الصفحات والمنشورات والحملات.' }
      ],
      process: [
        { t: 'الاستماع', d: 'نتحدث مع فريقك ونراجع أكثر الأسئلة التي يطرحها العملاء.' },
        { t: 'التخطيط', d: 'نتفق على تقويم محتوى بأولويات واضحة وبالخدمة التي تدعمها كل مادة.' },
        { t: 'الإنتاج', d: 'نكتب كل مادة ونحررها وننسقها ونرسلها إليك للتحقق من دقتها.' },
        { t: 'النشر والتطوير', d: 'ننشر ونربط ونحدّث المحتوى كلما عرفنا ما يستفيد منه القرّاء.' }
      ],
      exampleNote: 'دليل للمشترين ينظّم معلومات المنتجات والأقسام الخاصة بكل قطاع والأسئلة الشائعة في صفحة واحدة سهلة القراءة، مع مسار واضح لطلب عرض سعر.',
      faqs: [
        { q: 'من يكتب المحتوى؟', a: 'نكتبه نحن اعتماداً على مقابلات ومواد يقدمها فريقك، وتراجع كل مادة للتأكد من دقتها قبل نشرها.' },
        { q: 'هل تستخدمون الذكاء الاصطناعي في كتابة المقالات؟', a: 'قد نستعين بأدوات في البحث أو إعداد المخططات، لكن كل مادة منشورة يكتبها ويحررها ويدققها أشخاص، وتقوم على خبرتك الفعلية.' },
        { q: 'كم مرة يجب أن ننشر؟', a: 'بالقدر الذي تستطيع معه الحفاظ على الجودة. بضع مواد قوية ومترابطة تفيد عادةً أكثر من منشورات كثيرة ضعيفة.' },
        { q: 'هل تكتبون بالعربية والإنجليزية؟', a: 'نعم. ننشئ كل نسخة لقرّائها، مع الحفاظ على المعنى وتكييف الأمثلة والصياغة.' }
      ]
    }
  },
  {
    slug: 'social-media-marketing',
    icon: 'chat',
    group: 'content',
    work: null,
    articles: ['build-strong-online-presence', 'marketing-businesses-vs-consumers'],
    related: ['content-marketing', 'branding-and-brand-strategy', 'ppc-advertising'],
    en: {
      name: 'Social Media Marketing',
      short: 'A focused social presence on the platforms your customers use, with content your team can sustain and a clear route to WhatsApp or your website.',
      metaTitle: 'Social Media Marketing and Content Planning | NAFEER DIGITAL',
      metaDesc: 'Social media marketing from NAFEER DIGITAL: platform strategy, content calendars, design, LinkedIn for B2B and community management in English and Arabic.',
      what: [
        'Social media marketing is planning, creating and managing content on platforms such as LinkedIn, Instagram, Facebook and TikTok so that the right people recognise your brand and know how to reach you.',
        'We do not recommend being everywhere. We choose the one or two platforms that fit your audience, agree a rhythm your team can keep, and make sure every profile leads somewhere useful.'
      ],
      problems: [
        'You post occasionally, without a plan, and are unsure what is working.',
        'Your profiles look inconsistent with your website and brand.',
        'Messages and comments go unanswered for days.',
        'For B2B, your company and leadership are barely visible on LinkedIn.'
      ],
      deliver: [
        { t: 'Platform strategy', d: 'Which platforms to prioritise, what each is for, and what success looks like on each.' },
        { t: 'Content calendar', d: 'A monthly plan of posts, themes and formats linked to your services and campaigns.' },
        { t: 'Design and copy', d: 'Branded visuals and captions in English, Arabic or both.' },
        { t: 'LinkedIn for B2B', d: 'Company page and leadership profile guidance for businesses selling to other businesses.' },
        { t: 'Community routine', d: 'A response routine for comments and messages, with WhatsApp as the hand-off for enquiries.' }
      ],
      benefits: [
        { t: 'Recognisable brand', d: 'A consistent look and voice across every profile.' },
        { t: 'Less guesswork', d: 'A plan and simple monthly review replace random posting.' },
        { t: 'Faster responses', d: 'Enquiries from social channels reach the right person quickly.' },
        { t: 'Content that works twice', d: 'Posts can point to useful articles and pages on your website.' }
      ],
      process: [
        { t: 'Audit', d: 'We review your current profiles, audience and competitors’ activity.' },
        { t: 'Plan', d: 'We agree platforms, themes and a sustainable posting rhythm.' },
        { t: 'Produce', d: 'We create content in batches for your approval.' },
        { t: 'Review', d: 'We look at platform insights monthly and adjust themes and formats.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'Which platform is best for my business?', a: 'It depends on who you sell to. B2B companies often prioritise LinkedIn, while consumer brands may focus on Instagram, Facebook or TikTok. We recommend based on your audience, not on trends.' },
        { q: 'Do you run paid social ads too?', a: 'Paid social can be planned alongside organic content. See our PPC advertising service for how we approach paid campaigns.' },
        { q: 'Do you reply to comments and messages for us?', a: 'We can set up and run a response routine, and pass enquiries to your team on WhatsApp or email.' },
        { q: 'Can you post in Arabic?', a: 'Yes. We produce Arabic content written for Arabic-speaking audiences, not literal translations.' }
      ]
    },
    ar: {
      name: 'التسويق عبر وسائل التواصل الاجتماعي',
      short: 'حضور مركّز على المنصات التي يستخدمها عملاؤك، بمحتوى يستطيع فريقك الاستمرار فيه، ومسار واضح إلى واتساب أو موقعك.',
      metaTitle: 'التسويق عبر وسائل التواصل وتخطيط المحتوى | نفير الرقمي',
      metaDesc: 'التسويق عبر وسائل التواصل من نفير الرقمي: استراتيجية المنصات، وتقويم المحتوى، والتصميم، ولينكدإن للشركات، وإدارة التفاعل بالعربية والإنجليزية.',
      what: [
        'التسويق عبر وسائل التواصل هو تخطيط المحتوى وإنتاجه وإدارته على منصات مثل LinkedIn وInstagram وFacebook وTikTok، ليتعرّف الأشخاص المناسبون على علامتك ويعرفوا كيف يصلون إليك.',
        'لا ننصح بالوجود في كل مكان. نختار منصة أو اثنتين تناسبان جمهورك، ونتفق على وتيرة نشر يستطيع فريقك الحفاظ عليها، ونتأكد من أن كل حساب يقود إلى مكان مفيد.'
      ],
      problems: [
        'تنشر أحياناً دون خطة، ولا تعرف ما الذي ينجح.',
        'حساباتك لا تتسق مع موقعك وهويتك.',
        'الرسائل والتعليقات تبقى بلا رد لأيام.',
        'شركتك وقيادتها بالكاد تظهر على لينكدإن رغم أنك تبيع للشركات.'
      ],
      deliver: [
        { t: 'استراتيجية المنصات', d: 'أي المنصات تأتي أولاً، وما دور كل منها، وكيف يبدو النجاح على كل منصة.' },
        { t: 'تقويم المحتوى', d: 'خطة شهرية للمنشورات والمحاور والأشكال، مرتبطة بخدماتك وحملاتك.' },
        { t: 'التصميم والنصوص', d: 'تصاميم بهوية علامتك ونصوص بالعربية أو الإنجليزية أو كلتيهما.' },
        { t: 'لينكدإن للشركات', d: 'إرشادات لصفحة الشركة وحسابات القيادة للأنشطة التي تبيع لشركات أخرى.' },
        { t: 'روتين التفاعل', d: 'نظام للرد على التعليقات والرسائل، مع تحويل الاستفسارات إلى واتساب.' }
      ],
      benefits: [
        { t: 'علامة يسهل تمييزها', d: 'مظهر ونبرة متسقان في جميع الحسابات.' },
        { t: 'تخمين أقل', d: 'خطة ومراجعة شهرية بسيطة بدلاً من النشر العشوائي.' },
        { t: 'ردود أسرع', d: 'تصل استفسارات المنصات إلى الشخص المناسب بسرعة.' },
        { t: 'محتوى يعمل مرتين', d: 'يمكن للمنشورات أن تقود إلى مقالات وصفحات مفيدة في موقعك.' }
      ],
      process: [
        { t: 'المراجعة', d: 'نراجع حساباتك الحالية وجمهورك ونشاط المنافسين.' },
        { t: 'التخطيط', d: 'نتفق على المنصات والمحاور ووتيرة نشر قابلة للاستمرار.' },
        { t: 'الإنتاج', d: 'ننتج المحتوى على دفعات ونرسله لموافقتك.' },
        { t: 'المراجعة الدورية', d: 'نراجع إحصاءات المنصات شهرياً ونعدّل المحاور والأشكال.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'ما أفضل منصة لنشاطي؟', a: 'يعتمد ذلك على من تبيع له. كثيراً ما تبدأ الشركات التي تبيع لشركات أخرى بلينكدإن، بينما تركّز العلامات الاستهلاكية على إنستغرام أو فيسبوك أو تيك توك. نوصي بناءً على جمهورك لا على الموضة.' },
        { q: 'هل تديرون الإعلانات الممولة على المنصات أيضاً؟', a: 'يمكن تخطيط الإعلانات الممولة إلى جانب المحتوى المجاني. اطّلع على خدمة إعلانات الدفع مقابل النقرة لمعرفة طريقتنا في الحملات المدفوعة.' },
        { q: 'هل تردّون على التعليقات والرسائل نيابة عنا؟', a: 'يمكننا إعداد روتين للرد وتشغيله، وتحويل الاستفسارات إلى فريقك عبر واتساب أو البريد الإلكتروني.' },
        { q: 'هل يمكنكم النشر بالعربية؟', a: 'نعم. ننتج محتوى عربياً مكتوباً للجمهور العربي، لا ترجمة حرفية.' }
      ]
    }
  },
  {
    slug: 'email-marketing',
    icon: 'mail',
    group: 'content',
    work: null,
    articles: ['generate-high-quality-b2b-leads', 'data-analytics-marketing-performance'],
    related: ['content-marketing', 'b2b-lead-generation', 'marketing-analytics'],
    en: {
      name: 'Email Marketing',
      short: 'Permission-based emails that welcome new contacts, follow up on enquiries and keep existing customers informed, without spamming anyone.',
      metaTitle: 'Email Marketing, Newsletters and Automations | NAFEER DIGITAL',
      metaDesc: 'Email marketing from NAFEER DIGITAL: list strategy, welcome and follow-up sequences, newsletters, templates and deliverability basics for permission-based email.',
      what: [
        'Email marketing is sending useful, relevant messages to people who have agreed to hear from you, such as a welcome series for new subscribers, a follow-up after an enquiry or a regular update for existing customers.',
        'We focus on permission, relevance and deliverability: building lists properly, writing emails people want to open, and setting up the technical records that help your messages reach the inbox.'
      ],
      problems: [
        'Enquiries arrive, but there is no structured follow-up after the first reply.',
        'You have a contact list but rarely send anything to it.',
        'Emails land in spam or go out without proper sender authentication.',
        'Every campaign is written from scratch, so it never gets sent.'
      ],
      deliver: [
        { t: 'List and consent review', d: 'Where your contacts come from, what they agreed to receive and how to grow the list properly.' },
        { t: 'Automated sequences', d: 'Welcome, enquiry follow-up and re-engagement flows written around your sales process.' },
        { t: 'Newsletters and campaigns', d: 'Planned sends with clear subject lines, useful content and one main call to action.' },
        { t: 'Templates', d: 'Branded, mobile-friendly templates in English and Arabic, including right-to-left layouts.' },
        { t: 'Deliverability basics', d: 'Checks on sender authentication such as SPF, DKIM and DMARC, plus unsubscribe and list hygiene.' }
      ],
      benefits: [
        { t: 'Fewer leads forgotten', d: 'Every enquiry gets a timely, consistent follow-up.' },
        { t: 'A channel you own', d: 'Your list is not subject to a social platform’s algorithm.' },
        { t: 'Better inbox placement', d: 'Correct authentication and clean lists support deliverability.' },
        { t: 'Less effort per send', d: 'Templates and a plan make regular email realistic.' }
      ],
      process: [
        { t: 'Review', d: 'We look at your list, platform, past sends and sender setup.' },
        { t: 'Design the journey', d: 'We map which emails go to whom, and when.' },
        { t: 'Build', d: 'We write, design and test the emails and automations.' },
        { t: 'Measure', d: 'We review opens with caution, clicks, replies and unsubscribes, and refine.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'Which email platform do you use?', a: 'We work with the platform you already have where it is suitable, or recommend one that fits your size and budget.' },
        { q: 'Can we email people who have not subscribed?', a: 'We only run permission-based email. Sending unsolicited bulk email can breach privacy laws and harm your sender reputation.' },
        { q: 'Do you write Arabic emails?', a: 'Yes, with right-to-left templates that display correctly in common email apps.' },
        { q: 'How often should we send newsletters?', a: 'As often as you have something useful to say. A steady monthly email often works better than frequent filler.' }
      ]
    },
    ar: {
      name: 'التسويق عبر البريد الإلكتروني',
      short: 'رسائل مبنية على موافقة المستلم، ترحّب بالمشتركين الجدد، وتتابع الاستفسارات، وتُبقي العملاء على اطلاع دون إزعاج.',
      metaTitle: 'التسويق عبر البريد الإلكتروني والنشرات والرسائل التلقائية | نفير الرقمي',
      metaDesc: 'التسويق عبر البريد الإلكتروني من نفير الرقمي: استراتيجية القوائم، وسلاسل الترحيب والمتابعة، والنشرات الدورية، والقوالب، وأساسيات وصول الرسائل إلى البريد الوارد.',
      what: [
        'التسويق عبر البريد الإلكتروني هو إرسال رسائل مفيدة وذات صلة لأشخاص وافقوا على التواصل معهم، مثل سلسلة ترحيب للمشتركين الجدد، أو متابعة بعد استفسار، أو تحديث دوري للعملاء الحاليين.',
        'نركّز على الموافقة والصلة وقابلية الوصول: بناء القوائم بطريقة سليمة، وكتابة رسائل يرغب الناس في فتحها، وضبط السجلات التقنية التي تساعد رسائلك على الوصول إلى البريد الوارد.'
      ],
      problems: [
        'تصل الاستفسارات، لكن لا توجد متابعة منظمة بعد الرد الأول.',
        'لديك قائمة جهات اتصال لكنك نادراً ما ترسل إليها.',
        'تصل الرسائل إلى البريد المزعج أو تُرسل دون توثيق صحيح للمرسل.',
        'تُكتب كل حملة من الصفر، فلا تُرسل أبداً.'
      ],
      deliver: [
        { t: 'مراجعة القائمة والموافقات', d: 'من أين جاءت جهات الاتصال، وما الذي وافقت على تلقيه، وكيف تنمو القائمة بطريقة سليمة.' },
        { t: 'سلاسل تلقائية', d: 'رسائل ترحيب ومتابعة للاستفسارات وإعادة تفاعل، مكتوبة حول طريقة البيع لديك.' },
        { t: 'النشرات والحملات', d: 'إرسال مخطط بعناوين واضحة ومحتوى مفيد ودعوة رئيسية واحدة.' },
        { t: 'القوالب', d: 'قوالب بهوية علامتك ومتوافقة مع الهاتف، بالعربية والإنجليزية، مع تنسيق من اليمين إلى اليسار.' },
        { t: 'أساسيات الوصول', d: 'فحص توثيق المرسل عبر سجلات المصادقة المعروفة، مع خيار إلغاء الاشتراك ونظافة القائمة.' }
      ],
      benefits: [
        { t: 'عملاء محتملون لا يُنسون', d: 'يحصل كل استفسار على متابعة منتظمة وفي وقتها.' },
        { t: 'قناة تملكها', d: 'قائمتك لا تخضع لخوارزمية منصة تواصل.' },
        { t: 'وصول أفضل للبريد الوارد', d: 'التوثيق الصحيح والقوائم النظيفة يدعمان وصول الرسائل.' },
        { t: 'جهد أقل لكل إرسال', d: 'القوالب والخطة تجعل الإرسال المنتظم ممكناً.' }
      ],
      process: [
        { t: 'المراجعة', d: 'نراجع قائمتك ومنصتك ورسائلك السابقة وإعداد المرسل.' },
        { t: 'تصميم الرحلة', d: 'نحدد الرسائل ولمن تُرسل ومتى.' },
        { t: 'البناء', d: 'نكتب الرسائل والسلاسل التلقائية ونصممها ونختبرها.' },
        { t: 'القياس', d: 'نراجع معدلات الفتح بحذر، والنقرات والردود وإلغاء الاشتراك، ونحسّن.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'ما منصة البريد التي تستخدمونها؟', a: 'نعمل على المنصة التي لديك إن كانت مناسبة، أو نوصي بمنصة تلائم حجم نشاطك وميزانيتك.' },
        { q: 'هل يمكننا مراسلة من لم يشترك؟', a: 'نعمل فقط بالبريد المبني على الموافقة. فإرسال رسائل جماعية غير مطلوبة قد يخالف قوانين الخصوصية ويضر بسمعة المرسل.' },
        { q: 'هل تكتبون رسائل بالعربية؟', a: 'نعم، بقوالب من اليمين إلى اليسار تظهر بشكل صحيح في تطبيقات البريد الشائعة.' },
        { q: 'كم مرة نرسل النشرة؟', a: 'كلما كان لديك ما يفيد. رسالة شهرية منتظمة تنجح غالباً أكثر من رسائل متكررة بلا قيمة.' }
      ]
    }
  },
  {
    slug: 'website-design-development',
    icon: 'layout',
    group: 'web',
    work: 'tako-internship',
    articles: ['build-strong-online-presence', 'common-seo-mistakes'],
    related: ['technical-seo', 'branding-and-brand-strategy', 'seo'],
    en: {
      name: 'Website Design and Development',
      short: 'Fast, bilingual websites and landing pages that explain your offer clearly and turn visitors into WhatsApp conversations and enquiries.',
      metaTitle: 'Website Design and Development, English and Arabic | NAFEER DIGITAL',
      metaDesc: 'Website design and development from NAFEER DIGITAL: fast, mobile-first, SEO-ready websites and landing pages in English and Arabic, with full RTL support.',
      what: [
        'Your website is often the first serious look a customer takes at your business. We design and build sites and landing pages that make the offer clear within seconds, work well on a phone and make it easy to get in touch.',
        'We build with search and speed in mind from the start: clean structure, proper headings, compressed images, structured data and, where you need it, a complete Arabic version with right-to-left layout.'
      ],
      problems: [
        'Your current site looks dated, loads slowly or breaks on mobile.',
        'Visitors cannot tell quickly what you do or how to contact you.',
        'You need an Arabic version that is more than a translated copy.',
        'You are afraid a redesign will lose the visibility you already have.'
      ],
      deliver: [
        { t: 'Structure and copy', d: 'A sitemap and page-by-page messaging built around what customers need to know.' },
        { t: 'Design', d: 'A distinctive interface based on your brand, with clear hierarchy and calls to action.' },
        { t: 'Development', d: 'Fast, accessible, mobile-first pages with clean code and compressed images.' },
        { t: 'Bilingual and RTL', d: 'Separate English and Arabic pages with proper right-to-left layout and language tags.' },
        { t: 'Launch checks', d: 'Redirects, metadata, structured data, forms and WhatsApp links tested before and after launch.' }
      ],
      benefits: [
        { t: 'A clearer first impression', d: 'Visitors understand what you do and what to do next.' },
        { t: 'More conversations', d: 'WhatsApp, forms and contact details are visible at every key point.' },
        { t: 'Ready for search', d: 'SEO foundations are part of the build, not an afterthought.' },
        { t: 'Easy to grow', d: 'A consistent system of components makes adding pages simpler.' }
      ],
      process: [
        { t: 'Brief', d: 'We agree goals, audiences, pages and the main action you want visitors to take.' },
        { t: 'Design', d: 'We present the key pages for feedback before building everything.' },
        { t: 'Build and test', d: 'We develop, test on phones, tablets and desktops, and check every link.' },
        { t: 'Launch and support', d: 'We launch with redirects and monitoring, then help with updates.' }
      ],
      exampleNote: 'A mobile-friendly programme page that sets out benefits, eligibility and responsibilities, with a direct WhatsApp application route visible throughout the page.',
      faqs: [
        { q: 'How long does a website take?', a: 'A focused landing page can take a few weeks, while a multi-page bilingual site takes longer. We give a timeline after the brief, once the scope is clear.' },
        { q: 'Will a redesign hurt our current Google rankings?', a: 'A redesign always carries some risk, but it can be managed. We map old URLs to new ones with redirects, keep valuable content and check Search Console after launch.' },
        { q: 'Can we edit the website ourselves?', a: 'Yes. We can build on a platform your team can edit, or keep a lightweight static site and handle updates for you.' },
        { q: 'Do you build Arabic websites?', a: 'Yes. We build full Arabic versions with right-to-left layouts, Arabic typography and their own URLs and metadata.' }
      ]
    },
    ar: {
      name: 'تصميم المواقع وتطويرها',
      short: 'مواقع وصفحات هبوط سريعة وثنائية اللغة تشرح عرضك بوضوح، وتحوّل الزوار إلى محادثات واتساب واستفسارات.',
      metaTitle: 'تصميم المواقع وتطويرها بالعربية والإنجليزية | نفير الرقمي',
      metaDesc: 'تصميم المواقع وتطويرها من نفير الرقمي: مواقع وصفحات هبوط سريعة ومتوافقة مع الهاتف ومهيأة لمحركات البحث، بالعربية والإنجليزية مع دعم كامل للاتجاه من اليمين إلى اليسار.',
      what: [
        'غالباً ما يكون موقعك أول نظرة جادة يلقيها العميل على نشاطك. نصمم ونبني مواقع وصفحات هبوط توضّح العرض خلال ثوانٍ، وتعمل جيداً على الهاتف، وتجعل التواصل سهلاً.',
        'نبني مع مراعاة البحث والسرعة منذ البداية: بنية نظيفة، وعناوين مرتبة، وصور مضغوطة، وبيانات منظمة، ونسخة عربية كاملة باتجاه من اليمين إلى اليسار عند الحاجة.'
      ],
      problems: [
        'موقعك الحالي قديم المظهر، أو بطيء، أو لا يعمل جيداً على الهاتف.',
        'لا يفهم الزائر بسرعة ما تقدمه أو كيف يتواصل معك.',
        'تحتاج إلى نسخة عربية أكثر من مجرد ترجمة.',
        'تخشى أن تُفقدك إعادة التصميم الظهور الذي حققته.'
      ],
      deliver: [
        { t: 'البنية والنصوص', d: 'خريطة صفحات ورسائل لكل صفحة مبنية على ما يحتاج العميل إلى معرفته.' },
        { t: 'التصميم', d: 'واجهة مميزة مبنية على هويتك، بتسلسل واضح ودعوات تواصل بارزة.' },
        { t: 'التطوير', d: 'صفحات سريعة وسهلة الاستخدام ومصممة للهاتف أولاً، بشيفرة نظيفة وصور مضغوطة.' },
        { t: 'لغتان واتجاهان', d: 'صفحات عربية وإنجليزية مستقلة بتنسيق صحيح من اليمين إلى اليسار ووسوم لغة سليمة.' },
        { t: 'فحوصات الإطلاق', d: 'اختبار إعادة التوجيه والبيانات التعريفية والبيانات المنظمة والنماذج وروابط واتساب قبل الإطلاق وبعده.' }
      ],
      benefits: [
        { t: 'انطباع أول أوضح', d: 'يفهم الزائر ما تقدمه وما الخطوة التالية.' },
        { t: 'محادثات أكثر', d: 'واتساب والنماذج وبيانات التواصل ظاهرة في كل نقطة مهمة.' },
        { t: 'جاهز للبحث', d: 'أساسيات تحسين البحث جزء من البناء لا إضافة لاحقة.' },
        { t: 'سهل التوسع', d: 'نظام مكونات متسق يسهّل إضافة الصفحات.' }
      ],
      process: [
        { t: 'الموجز', d: 'نتفق على الأهداف والجمهور والصفحات والإجراء الرئيسي المطلوب من الزائر.' },
        { t: 'التصميم', d: 'نعرض الصفحات الأساسية لأخذ ملاحظاتك قبل بناء الموقع كاملاً.' },
        { t: 'البناء والاختبار', d: 'نطوّر ونختبر على الهواتف والأجهزة اللوحية والحواسيب ونفحص كل رابط.' },
        { t: 'الإطلاق والدعم', d: 'نطلق الموقع مع إعادة التوجيه والمتابعة، ثم نساعد في التحديثات.' }
      ],
      exampleNote: 'صفحة برنامج متوافقة مع الهاتف تعرض المزايا ومتطلبات الأهلية والمسؤوليات، مع مسار مباشر للتقديم عبر واتساب ظاهر على امتداد الصفحة.',
      faqs: [
        { q: 'كم يستغرق بناء الموقع؟', a: 'قد تستغرق صفحة الهبوط المركّزة بضعة أسابيع، بينما يحتاج الموقع متعدد الصفحات وثنائي اللغة وقتاً أطول. نحدد الجدول الزمني بعد الموجز عندما يتضح نطاق العمل.' },
        { q: 'هل تضر إعادة التصميم بترتيبنا الحالي في جوجل؟', a: 'تحمل إعادة التصميم دائماً بعض المخاطر، لكن يمكن إدارتها. نربط الروابط القديمة بالجديدة عبر إعادة التوجيه، ونحافظ على المحتوى القيّم، ونراجع Search Console بعد الإطلاق.' },
        { q: 'هل يمكننا تعديل الموقع بأنفسنا؟', a: 'نعم. يمكننا البناء على منصة يستطيع فريقك تعديلها، أو إبقاء الموقع خفيفاً وثابتاً ونتولى نحن التحديثات.' },
        { q: 'هل تبنون مواقع عربية؟', a: 'نعم. نبني نسخاً عربية كاملة باتجاه من اليمين إلى اليسار، وخطوط عربية، وروابط وبيانات تعريفية خاصة بها.' }
      ]
    }
  },
  {
    slug: 'branding-and-brand-strategy',
    icon: 'diamond',
    group: 'web',
    work: null,
    articles: ['build-strong-online-presence', 'why-every-business-needs-marketing-strategy'],
    related: ['website-design-development', 'digital-marketing-strategy', 'social-media-marketing'],
    en: {
      name: 'Branding and Brand Strategy',
      short: 'Clear positioning, messaging and a consistent visual identity, so customers understand quickly why they should choose you.',
      metaTitle: 'Branding, Positioning and Brand Strategy | NAFEER DIGITAL',
      metaDesc: 'Branding and brand strategy from NAFEER DIGITAL: positioning, messaging, visual identity systems and bilingual brand guidelines for English and Arabic markets.',
      what: [
        'A brand is what people understand and feel about your business. Brand strategy decides what you want that to be: who you serve, what makes you different and how you say it. Visual identity then makes it recognisable.',
        'We help you put that into words and a practical system of logo use, colour, typography and tone, so your website, social profiles, proposals and campaigns look and sound like one company.'
      ],
      problems: [
        'Customers struggle to explain what makes you different from competitors.',
        'Your logo, colours and tone vary from one channel to the next.',
        'Your English and Arabic materials feel like two different companies.',
        'You are entering a new market and need to present the business clearly.'
      ],
      deliver: [
        { t: 'Positioning', d: 'Who you serve, the problem you solve and the reasons to choose you, in a few clear sentences.' },
        { t: 'Messaging', d: 'Key messages, a short brand story and value statements for each audience.' },
        { t: 'Visual identity system', d: 'Rules for logo use, colour, typography, imagery and layout, built around your existing logo or a refreshed one.' },
        { t: 'Bilingual tone of voice', d: 'Guidance on how the brand sounds in English and in Arabic.' },
        { t: 'Brand guidelines', d: 'A practical document and templates your team and suppliers can follow.' }
      ],
      benefits: [
        { t: 'Easier choices for customers', d: 'A clear difference helps people decide.' },
        { t: 'Consistency everywhere', d: 'Every touchpoint reinforces the same impression.' },
        { t: 'Faster marketing', d: 'Guidelines and templates reduce back-and-forth on every new piece.' },
        { t: 'Ready for new markets', d: 'A coherent bilingual identity travels well.' }
      ],
      process: [
        { t: 'Research', d: 'Interviews with your team, a look at customers and competitors.' },
        { t: 'Define', d: 'We agree positioning and messaging before any visual work.' },
        { t: 'Design', d: 'We develop the identity system and apply it to real examples.' },
        { t: 'Roll out', d: 'We deliver guidelines and templates and help apply them.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'Do we need a new logo?', a: 'Not necessarily. Often the existing logo is fine and what is missing is a consistent system around it. We will tell you honestly which applies.' },
        { q: 'What is the difference between a brand and a logo?', a: 'A logo is one visual symbol. A brand includes your positioning, messages, tone, visual system and the experience customers have with you.' },
        { q: 'Can you create an Arabic version of our brand?', a: 'Yes. We can adapt messaging and tone for Arabic audiences and define how your identity works in right-to-left layouts.' },
        { q: 'What do we receive at the end?', a: 'Usually a positioning and messaging document, a visual identity system, brand guidelines and a set of practical templates.' }
      ]
    },
    ar: {
      name: 'الهوية التجارية واستراتيجية العلامة',
      short: 'تموضع واضح ورسائل محددة وهوية بصرية متسقة، ليفهم العملاء بسرعة لماذا يختارونك.',
      metaTitle: 'الهوية التجارية والتموضع واستراتيجية العلامة | نفير الرقمي',
      metaDesc: 'الهوية التجارية واستراتيجية العلامة من نفير الرقمي: التموضع، والرسائل، وأنظمة الهوية البصرية، وأدلة العلامة ثنائية اللغة للأسواق العربية والإنجليزية.',
      what: [
        'العلامة التجارية هي ما يفهمه الناس ويشعرون به تجاه نشاطك. وتحدد استراتيجية العلامة ما تريده لها: من تخدم، وما الذي يميزك، وكيف تقول ذلك. ثم تجعلها الهوية البصرية سهلة التمييز.',
        'نساعدك على صياغة ذلك بالكلمات وفي نظام عملي لاستخدام الشعار والألوان والخطوط والنبرة، ليبدو موقعك وحساباتك وعروضك وحملاتك كشركة واحدة.'
      ],
      problems: [
        'يصعب على العملاء شرح ما يميزك عن المنافسين.',
        'يختلف شعارك وألوانك ونبرتك من قناة إلى أخرى.',
        'موادك العربية والإنجليزية تبدو كأنها لشركتين مختلفتين.',
        'تدخل سوقاً جديدة وتحتاج إلى تقديم نشاطك بوضوح.'
      ],
      deliver: [
        { t: 'التموضع', d: 'من تخدم، والمشكلة التي تحلها، وأسباب اختيارك، في جمل قليلة واضحة.' },
        { t: 'الرسائل', d: 'رسائل أساسية وقصة مختصرة للعلامة وعبارات قيمة لكل جمهور.' },
        { t: 'نظام الهوية البصرية', d: 'قواعد استخدام الشعار والألوان والخطوط والصور والتنسيق، مبنية حول شعارك الحالي أو نسخة مطوّرة منه.' },
        { t: 'نبرة بلغتين', d: 'إرشادات لطريقة حديث العلامة بالعربية والإنجليزية.' },
        { t: 'دليل العلامة', d: 'وثيقة عملية وقوالب يلتزم بها فريقك ومورّدوك.' }
      ],
      benefits: [
        { t: 'قرار أسهل للعميل', d: 'التميّز الواضح يساعد الناس على الاختيار.' },
        { t: 'اتساق في كل مكان', d: 'كل نقطة تواصل تعزز الانطباع نفسه.' },
        { t: 'تسويق أسرع', d: 'الأدلة والقوالب تقلل المراجعات المتكررة لكل مادة جديدة.' },
        { t: 'جاهزية لأسواق جديدة', d: 'الهوية المتماسكة بلغتين تنتقل بسهولة.' }
      ],
      process: [
        { t: 'البحث', d: 'مقابلات مع فريقك، ونظرة على العملاء والمنافسين.' },
        { t: 'التحديد', d: 'نتفق على التموضع والرسائل قبل أي عمل بصري.' },
        { t: 'التصميم', d: 'نطوّر نظام الهوية ونطبقه على أمثلة فعلية.' },
        { t: 'التطبيق', d: 'نسلّم الدليل والقوالب ونساعد في تطبيقها.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'هل نحتاج إلى شعار جديد؟', a: 'ليس بالضرورة. كثيراً ما يكون الشعار الحالي مناسباً وما ينقص هو نظام متسق حوله. سنخبرك بصراحة أيهما ينطبق عليك.' },
        { q: 'ما الفرق بين العلامة التجارية والشعار؟', a: 'الشعار رمز بصري واحد. أما العلامة فتشمل التموضع والرسائل والنبرة والنظام البصري والتجربة التي يعيشها العملاء معك.' },
        { q: 'هل يمكنكم إعداد نسخة عربية من علامتنا؟', a: 'نعم. نكيّف الرسائل والنبرة للجمهور العربي، ونحدد طريقة عمل هويتك في التنسيقات من اليمين إلى اليسار.' },
        { q: 'ماذا نتسلم في النهاية؟', a: 'عادةً وثيقة للتموضع والرسائل، ونظام هوية بصرية، ودليل للعلامة، ومجموعة قوالب عملية.' }
      ]
    }
  },
  {
    slug: 'ppc-advertising',
    icon: 'target',
    group: 'growth',
    work: null,
    articles: ['seo-vs-paid-advertising', 'data-analytics-marketing-performance'],
    related: ['google-ads', 'marketing-analytics', 'social-media-marketing'],
    en: {
      name: 'PPC Advertising',
      short: 'Paid campaigns on search and social platforms, planned around a clear budget, a specific audience and a measurable enquiry.',
      metaTitle: 'PPC Advertising and Paid Social Campaigns | NAFEER DIGITAL',
      metaDesc: 'PPC advertising from NAFEER DIGITAL: campaign planning, audience targeting, ad copy, landing pages and conversion tracking across search and social platforms.',
      what: [
        'Pay-per-click advertising places your message in front of a chosen audience on platforms such as Google, Meta (Facebook and Instagram) or LinkedIn, and you pay when people click or engage. It can bring visibility quickly, but only while the budget runs.',
        'We plan campaigns backwards from the result you want, usually a qualified enquiry or WhatsApp conversation, and make sure tracking, landing pages and follow-up are ready before money is spent.'
      ],
      problems: [
        'You have spent on ads before but cannot tell which ones produced enquiries.',
        'Clicks arrive, but the landing page does not convert them.',
        'Targeting is broad, so ads reach people who will never buy.',
        'You need visibility for a launch or offer while SEO is still developing.'
      ],
      deliver: [
        { t: 'Campaign plan', d: 'Goals, audiences, platforms, budget split and success measures agreed before launch.' },
        { t: 'Tracking setup', d: 'Conversion tracking for forms, calls and WhatsApp clicks, where platforms and consent rules allow.' },
        { t: 'Ad copy and creative', d: 'Ads in English or Arabic that match the search or audience they target.' },
        { t: 'Landing pages', d: 'Pages built for the campaign’s promise, with one clear next step.' },
        { t: 'Ongoing management', d: 'Regular checks on search terms, audiences, budgets and creative, with written updates.' }
      ],
      benefits: [
        { t: 'Visibility when you need it', d: 'Useful for launches, seasonal offers and testing new markets.' },
        { t: 'Budget control', d: 'You set the spend, audience and locations.' },
        { t: 'Clear learning', d: 'Campaigns show which messages and audiences respond.' },
        { t: 'Works alongside SEO', d: 'Paid insight can inform which pages and topics to invest in organically.' }
      ],
      process: [
        { t: 'Plan', d: 'We agree the goal, budget, audience and what a good enquiry looks like.' },
        { t: 'Prepare', d: 'We set up tracking, landing pages and campaigns, then review them with you.' },
        { t: 'Launch', d: 'Campaigns go live with close monitoring in the first weeks.' },
        { t: 'Optimise', d: 'We refine targeting, bids and creative based on real results.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'How much should we spend on ads?', a: 'There is no universal number. It depends on your market, the platforms and what an enquiry is worth to you. We usually suggest a test budget you are comfortable with, then adjust based on results.' },
        { q: 'Do you guarantee a return on ad spend?', a: 'No. Results depend on many factors outside our control, including competition and your offer. We do commit to clear tracking, careful management and honest reporting.' },
        { q: 'Is the ad budget included in your fee?', a: 'No. Ad spend is paid directly to the platform from your own account, so you keep ownership and full visibility.' },
        { q: 'Which platforms do you run ads on?', a: 'Mainly Google Ads, Meta (Facebook and Instagram) and LinkedIn, chosen by where your audience is.' }
      ]
    },
    ar: {
      name: 'إعلانات الدفع مقابل النقرة (PPC)',
      short: 'حملات مدفوعة على منصات البحث والتواصل، مخططة حول ميزانية واضحة وجمهور محدد واستفسار قابل للقياس.',
      metaTitle: 'إعلانات الدفع مقابل النقرة والحملات على منصات التواصل | نفير الرقمي',
      metaDesc: 'إعلانات الدفع مقابل النقرة من نفير الرقمي: تخطيط الحملات، واستهداف الجمهور، ونصوص الإعلانات، وصفحات الهبوط، وتتبع التحويلات على منصات البحث والتواصل.',
      what: [
        'تضع إعلانات الدفع مقابل النقرة رسالتك أمام جمهور تختاره على منصات مثل جوجل وMeta (فيسبوك وإنستغرام) ولينكدإن، وتدفع عندما ينقر الناس أو يتفاعلون. يمكنها أن تمنحك ظهوراً سريعاً، لكن فقط ما دامت الميزانية مستمرة.',
        'نخطط الحملات انطلاقاً من النتيجة التي تريدها، وغالباً ما تكون استفساراً مناسباً أو محادثة واتساب، ونتأكد من جاهزية التتبع وصفحات الهبوط والمتابعة قبل إنفاق أي مبلغ.'
      ],
      problems: [
        'أنفقت على الإعلانات سابقاً ولا تعرف أيها جلب استفسارات.',
        'تصل النقرات، لكن صفحة الهبوط لا تحوّلها.',
        'الاستهداف واسع، فتصل الإعلانات إلى من لن يشتري أبداً.',
        'تحتاج إلى ظهور لإطلاق أو عرض بينما لا يزال تحسين البحث في طور النمو.'
      ],
      deliver: [
        { t: 'خطة الحملة', d: 'الأهداف والجمهور والمنصات وتوزيع الميزانية ومقاييس النجاح، متفق عليها قبل الإطلاق.' },
        { t: 'إعداد التتبع', d: 'تتبع التحويلات للنماذج والاتصالات ونقرات واتساب، بحسب ما تسمح به المنصات وقواعد الموافقة.' },
        { t: 'نصوص الإعلانات وتصاميمها', d: 'إعلانات بالعربية أو الإنجليزية تناسب البحث أو الجمهور المستهدف.' },
        { t: 'صفحات الهبوط', d: 'صفحات مبنية على وعد الحملة، بخطوة تالية واحدة وواضحة.' },
        { t: 'إدارة مستمرة', d: 'مراجعة دورية لعبارات البحث والجمهور والميزانيات والتصاميم، مع تحديثات مكتوبة.' }
      ],
      benefits: [
        { t: 'ظهور وقت الحاجة', d: 'مفيد للإطلاقات والعروض الموسمية واختبار أسواق جديدة.' },
        { t: 'تحكم في الميزانية', d: 'أنت من يحدد الإنفاق والجمهور والمواقع الجغرافية.' },
        { t: 'تعلّم واضح', d: 'تُظهر الحملات أي الرسائل والجماهير تستجيب.' },
        { t: 'تكامل مع تحسين البحث', d: 'يمكن لبيانات الإعلانات أن توجّه الاستثمار في الصفحات والموضوعات العضوية.' }
      ],
      process: [
        { t: 'التخطيط', d: 'نتفق على الهدف والميزانية والجمهور وشكل الاستفسار الجيد.' },
        { t: 'التحضير', d: 'نضبط التتبع وصفحات الهبوط والحملات ونراجعها معك.' },
        { t: 'الإطلاق', d: 'تنطلق الحملات مع متابعة دقيقة في الأسابيع الأولى.' },
        { t: 'التحسين', d: 'نحسّن الاستهداف والمزايدات والتصاميم بناءً على النتائج الفعلية.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'كم يجب أن ننفق على الإعلانات؟', a: 'لا يوجد رقم واحد للجميع. يعتمد ذلك على سوقك والمنصات وقيمة الاستفسار بالنسبة لك. نقترح عادةً ميزانية تجريبية مريحة لك، ثم نعدّلها بناءً على النتائج.' },
        { q: 'هل تضمنون عائداً على الإنفاق الإعلاني؟', a: 'لا. تعتمد النتائج على عوامل كثيرة خارج سيطرتنا، منها المنافسة وطبيعة عرضك. ما نلتزم به هو تتبع واضح وإدارة دقيقة وتقارير صادقة.' },
        { q: 'هل الميزانية الإعلانية ضمن أتعابكم؟', a: 'لا. تُدفع الميزانية الإعلانية مباشرة للمنصة من حسابك أنت، فتبقى ملكيتها ورؤيتها الكاملة لديك.' },
        { q: 'على أي منصات تديرون الإعلانات؟', a: 'أساساً إعلانات جوجل وMeta (فيسبوك وإنستغرام) ولينكدإن، ونختار بحسب مكان جمهورك.' }
      ]
    }
  },
  {
    slug: 'google-ads',
    icon: 'cursor',
    group: 'growth',
    work: null,
    articles: ['seo-vs-paid-advertising', 'data-analytics-marketing-performance'],
    related: ['ppc-advertising', 'seo', 'marketing-analytics'],
    en: {
      name: 'Google Ads Management',
      short: 'Search campaigns that reach people at the moment they look for your service, with careful keyword control and conversion tracking.',
      metaTitle: 'Google Ads Management and Search Campaigns | NAFEER DIGITAL',
      metaDesc: 'Google Ads management from NAFEER DIGITAL: search campaign structure, keyword and negative keyword control, ad copy, conversion tracking and regular search-term reviews.',
      what: [
        'Google Ads lets your business appear in paid positions when people search for specific terms. Because the searcher is already looking for something, search campaigns can be a direct way to reach buyers, if keywords, ads and landing pages are well matched.',
        'We set up and manage Google Ads accounts with a focus on relevance and control: tightly grouped keywords, negative keywords to filter out unsuitable searches, and tracking that shows which clicks became enquiries.'
      ],
      problems: [
        'Your ads show for irrelevant searches and the budget disappears quickly.',
        'The account was set up once and has not been reviewed since.',
        'You do not know whether ads produce calls, forms or WhatsApp messages.',
        'Ads send everyone to the homepage instead of a relevant page.'
      ],
      deliver: [
        { t: 'Account review or setup', d: 'Campaign structure organised by service and location, with sensible budgets and bidding.' },
        { t: 'Keyword control', d: 'Match types and negative keyword lists to keep ads relevant.' },
        { t: 'Ads and assets', d: 'Responsive search ads and assets such as sitelinks and calls, in English or Arabic.' },
        { t: 'Conversion tracking', d: 'Form, call and WhatsApp click tracking through Google tag or Tag Manager, with consent in mind.' },
        { t: 'Search-term reviews', d: 'Regular reviews of the actual searches that triggered your ads, with clear notes on changes.' }
      ],
      benefits: [
        { t: 'Reach active searchers', d: 'Appear when people are already looking for what you offer.' },
        { t: 'Less wasted spend', d: 'Negative keywords and reviews filter out unsuitable traffic.' },
        { t: 'Clear attribution', d: 'See which campaigns lead to enquiries, within the limits of tracking.' },
        { t: 'Full ownership', d: 'The account stays in your name with your billing.' }
      ],
      process: [
        { t: 'Audit', d: 'We review your account or plan a new one around your services.' },
        { t: 'Build', d: 'We set up campaigns, ads, assets and tracking.' },
        { t: 'Launch', d: 'We monitor closely and filter out poor search terms early.' },
        { t: 'Improve', d: 'We refine keywords, ads and landing pages from real data.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'What is the difference between Google Ads and SEO?', a: 'Google Ads are paid placements that appear while you pay. SEO aims for unpaid organic results that take longer to earn. Many businesses use both, for different purposes.' },
        { q: 'Do you use Performance Max?', a: 'Where it suits the goal and there is enough conversion data. For many service businesses we start with focused search campaigns, which give more control.' },
        { q: 'Who owns the Google Ads account?', a: 'You do. We work inside your account with access you can remove at any time.' },
        { q: 'How quickly can ads go live?', a: 'Once tracking, ads and landing pages are approved, campaigns can usually launch soon after Google’s ad review.' }
      ]
    },
    ar: {
      name: 'إدارة إعلانات جوجل',
      short: 'حملات بحث تصل إلى الناس لحظة بحثهم عن خدمتك، مع تحكم دقيق في الكلمات المفتاحية وتتبع للتحويلات.',
      metaTitle: 'إدارة إعلانات جوجل وحملات البحث | نفير الرقمي',
      metaDesc: 'إدارة إعلانات جوجل من نفير الرقمي: بنية حملات البحث، والتحكم في الكلمات المفتاحية والكلمات المستبعدة، ونصوص الإعلانات، وتتبع التحويلات، ومراجعة عبارات البحث بانتظام.',
      what: [
        'تتيح إعلانات جوجل لنشاطك الظهور في المواضع المدفوعة عندما يبحث الناس عن عبارات محددة. ولأن الباحث يبحث بالفعل عن شيء ما، قد تكون حملات البحث طريقاً مباشراً للوصول إلى المشترين، إذا تطابقت الكلمات والإعلانات وصفحات الهبوط جيداً.',
        'ننشئ حسابات إعلانات جوجل وندير حملاتها مع التركيز على الصلة والتحكم: كلمات مفتاحية مجمّعة بدقة، وكلمات مستبعدة لتصفية عمليات البحث غير المناسبة، وتتبع يوضح أي النقرات تحولت إلى استفسارات.'
      ],
      problems: [
        'تظهر إعلاناتك في عمليات بحث غير ذات صلة وتنفد الميزانية بسرعة.',
        'أُعد الحساب مرة واحدة ولم يُراجع منذ ذلك الحين.',
        'لا تعرف هل تجلب الإعلانات اتصالات أو نماذج أو رسائل واتساب.',
        'ترسل الإعلانات الجميع إلى الصفحة الرئيسية بدلاً من صفحة مناسبة.'
      ],
      deliver: [
        { t: 'مراجعة الحساب أو إعداده', d: 'بنية حملات منظمة حسب الخدمة والموقع، بميزانيات ومزايدات معقولة.' },
        { t: 'التحكم في الكلمات', d: 'أنواع المطابقة وقوائم الكلمات المستبعدة للحفاظ على صلة الإعلانات.' },
        { t: 'الإعلانات والإضافات', d: 'إعلانات بحث متجاوبة وإضافات مثل روابط الصفحات والاتصال، بالعربية أو الإنجليزية.' },
        { t: 'تتبع التحويلات', d: 'تتبع النماذج والاتصالات ونقرات واتساب عبر وسم جوجل أو Tag Manager، مع مراعاة الموافقة.' },
        { t: 'مراجعة عبارات البحث', d: 'مراجعة منتظمة لعمليات البحث الفعلية التي أظهرت إعلاناتك، مع ملاحظات واضحة عن التعديلات.' }
      ],
      benefits: [
        { t: 'الوصول إلى من يبحث الآن', d: 'اظهر عندما يبحث الناس بالفعل عمّا تقدمه.' },
        { t: 'هدر أقل', d: 'الكلمات المستبعدة والمراجعات تصفي الزيارات غير المناسبة.' },
        { t: 'نسب أوضح للنتائج', d: 'اعرف أي الحملات تقود إلى استفسارات، ضمن حدود التتبع.' },
        { t: 'ملكية كاملة', d: 'يبقى الحساب باسمك وبوسيلة الدفع الخاصة بك.' }
      ],
      process: [
        { t: 'التدقيق', d: 'نراجع حسابك أو نخطط حساباً جديداً حول خدماتك.' },
        { t: 'البناء', d: 'نعدّ الحملات والإعلانات والإضافات والتتبع.' },
        { t: 'الإطلاق', d: 'نتابع عن قرب ونستبعد عبارات البحث الضعيفة مبكراً.' },
        { t: 'التحسين', d: 'نحسّن الكلمات والإعلانات وصفحات الهبوط من البيانات الفعلية.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'ما الفرق بين إعلانات جوجل وتحسين محركات البحث؟', a: 'إعلانات جوجل مواضع مدفوعة تظهر ما دمت تدفع. أما تحسين البحث فيستهدف النتائج العضوية غير المدفوعة التي تحتاج وقتاً أطول. وكثير من الأنشطة تستخدم الاثنين لأغراض مختلفة.' },
        { q: 'هل تستخدمون حملات الأداء الأقصى؟', a: 'عندما تناسب الهدف وتتوفر بيانات تحويل كافية. ولكثير من أنشطة الخدمات نبدأ بحملات بحث مركّزة تمنح تحكماً أكبر.' },
        { q: 'من يملك حساب إعلانات جوجل؟', a: 'أنت. نعمل داخل حسابك بصلاحية يمكنك إلغاؤها في أي وقت.' },
        { q: 'متى يمكن إطلاق الإعلانات؟', a: 'بعد اعتماد التتبع والإعلانات وصفحات الهبوط، يمكن عادةً إطلاق الحملات بعد مراجعة جوجل للإعلانات بوقت قصير.' }
      ]
    }
  },
  {
    slug: 'b2b-lead-generation',
    icon: 'handshake',
    group: 'growth',
    work: 'tako-digital-marketing',
    articles: ['generate-high-quality-b2b-leads', 'marketing-businesses-vs-consumers', 'attract-international-customers'],
    related: ['content-marketing', 'email-marketing', 'seo'],
    en: {
      name: 'B2B Lead Generation',
      short: 'Content, search and outreach that help the right business buyers find you, understand your capability and send a qualified enquiry.',
      metaTitle: 'B2B Lead Generation for Manufacturers and Service Firms | NAFEER DIGITAL',
      metaDesc: 'B2B lead generation from NAFEER DIGITAL: ideal customer profiles, buyer-focused content, RFQ and enquiry pages, LinkedIn and email outreach for manufacturers and B2B firms.',
      what: [
        'B2B lead generation means attracting and qualifying business buyers such as procurement managers, distributors and technical teams, who need more information and more people involved before they buy.',
        'We help you define who your best buyers are, give them the evidence they look for (capabilities, certifications, process and FAQs), and make it easy to send a useful enquiry, whether through your website, WhatsApp, email or LinkedIn.'
      ],
      problems: [
        'Your sales still depend on trade shows, referrals and a few long-standing customers.',
        'Overseas or new buyers cannot easily see what you make and how to order.',
        'Enquiries are vague, so your team spends time on poor-fit leads.',
        'You have expertise but no content that shows it to buyers.'
      ],
      deliver: [
        { t: 'Ideal customer profile', d: 'The industries, roles and markets most worth targeting, and what each needs to see.' },
        { t: 'Buyer-focused pages', d: 'Capability, product and industry pages that answer procurement questions clearly.' },
        { t: 'Enquiry and RFQ paths', d: 'Forms and WhatsApp routes that collect the details your team needs to respond.' },
        { t: 'LinkedIn and email outreach', d: 'Personal, relevant outreach to defined accounts, within platform rules and privacy law.' },
        { t: 'Lead handling', d: 'A simple process for qualifying, responding to and following up every enquiry.' }
      ],
      benefits: [
        { t: 'Better-fit enquiries', d: 'Clear information filters out buyers you cannot serve.' },
        { t: 'Less reliance on events', d: 'Buyers can research and contact you year-round.' },
        { t: 'Faster sales conversations', d: 'Buyers arrive already informed about your capability.' },
        { t: 'Reach new markets', d: 'Content in English and Arabic can open conversations in more regions.' }
      ],
      process: [
        { t: 'Define', d: 'We agree target buyers, markets and what makes an enquiry qualified.' },
        { t: 'Build the evidence', d: 'We create or improve the pages and content buyers need.' },
        { t: 'Reach out', d: 'We run search, content and outreach activities towards the target accounts.' },
        { t: 'Qualify and follow up', d: 'We review enquiries with you and refine targeting and messaging.' }
      ],
      exampleNote: 'An export guide for Malaysian manufacturers with a six-step plan, common mistakes, monthly measures and clear enquiry routes by form and WhatsApp.',
      faqs: [
        { q: 'Do you sell lead lists?', a: 'No. We do not sell or buy contact lists. Outreach is aimed at defined accounts and follows platform rules and privacy law.' },
        { q: 'How do you define a qualified lead?', a: 'Together with you, usually by industry, company type, location, need and timeline, so we are measuring enquiries your sales team actually wants.' },
        { q: 'Is this suitable for manufacturers?', a: 'Yes. Manufacturers and industrial suppliers often benefit from clear capability pages and export-ready content, as in our work with TAKO.' },
        { q: 'How long before enquiries arrive?', a: 'It varies by market and sales cycle. Outreach can start conversations sooner, while content and SEO build over a longer period.' }
      ]
    },
    ar: {
      name: 'توليد العملاء المحتملين بين الشركات',
      short: 'محتوى وبحث وتواصل مباشر يساعد المشترين المناسبين من الشركات على إيجادك وفهم قدراتك وإرسال استفسار جاد.',
      metaTitle: 'توليد العملاء المحتملين للمصنّعين وشركات الخدمات | نفير الرقمي',
      metaDesc: 'توليد العملاء المحتملين بين الشركات من نفير الرقمي: ملف العميل المثالي، ومحتوى موجه للمشترين، وصفحات طلب عروض الأسعار، والتواصل عبر لينكدإن والبريد للمصنّعين والشركات.',
      what: [
        'يعني توليد العملاء المحتملين بين الشركات جذب المشترين من الشركات وتأهيلهم، مثل مديري المشتريات والموزعين والفرق الفنية، وهؤلاء يحتاجون إلى معلومات أكثر وأشخاص أكثر قبل قرار الشراء.',
        'نساعدك على تحديد أفضل المشترين لك، ونقدّم لهم الأدلة التي يبحثون عنها كالقدرات والشهادات وطريقة العمل والأسئلة الشائعة، ونجعل إرسال استفسار مفيد أمراً سهلاً عبر موقعك أو واتساب أو البريد أو لينكدإن.'
      ],
      problems: [
        'لا تزال مبيعاتك تعتمد على المعارض والتوصيات وعدد قليل من العملاء القدامى.',
        'لا يرى المشترون الجدد أو الدوليون بسهولة ما تصنعه وكيف يطلبون.',
        'الاستفسارات غامضة، فيقضي فريقك وقته مع عملاء غير مناسبين.',
        'لديك خبرة لكن لا يوجد محتوى يعرضها للمشترين.'
      ],
      deliver: [
        { t: 'ملف العميل المثالي', d: 'القطاعات والأدوار والأسواق الأجدر بالاستهداف، وما يحتاج كل منها إلى رؤيته.' },
        { t: 'صفحات موجهة للمشترين', d: 'صفحات للقدرات والمنتجات والقطاعات تجيب بوضوح عن أسئلة المشتريات.' },
        { t: 'مسارات الاستفسار وطلب الأسعار', d: 'نماذج ومسارات واتساب تجمع التفاصيل التي يحتاجها فريقك للرد.' },
        { t: 'التواصل عبر لينكدإن والبريد', d: 'تواصل شخصي وذو صلة مع حسابات محددة، ضمن قواعد المنصات وقوانين الخصوصية.' },
        { t: 'إدارة العملاء المحتملين', d: 'إجراء بسيط لتأهيل كل استفسار والرد عليه ومتابعته.' }
      ],
      benefits: [
        { t: 'استفسارات أنسب', d: 'المعلومات الواضحة تستبعد المشترين الذين لا تستطيع خدمتهم.' },
        { t: 'اعتماد أقل على المعارض', d: 'يستطيع المشترون البحث عنك والتواصل معك طوال العام.' },
        { t: 'محادثات بيع أسرع', d: 'يصل المشتري وهو يعرف قدراتك مسبقاً.' },
        { t: 'أسواق جديدة', d: 'المحتوى بالعربية والإنجليزية يفتح محادثات في مناطق أكثر.' }
      ],
      process: [
        { t: 'التحديد', d: 'نتفق على المشترين والأسواق المستهدفة وما يجعل الاستفسار مؤهلاً.' },
        { t: 'بناء الأدلة', d: 'ننشئ الصفحات والمحتوى الذي يحتاجه المشترون أو نحسّنه.' },
        { t: 'التواصل', d: 'ننفّذ أنشطة البحث والمحتوى والتواصل نحو الحسابات المستهدفة.' },
        { t: 'التأهيل والمتابعة', d: 'نراجع الاستفسارات معك ونحسّن الاستهداف والرسائل.' }
      ],
      exampleNote: 'دليل تصدير للمصنّعين الماليزيين يتضمن خطة من ست خطوات، والأخطاء الشائعة، ومقاييس شهرية، ومسارات واضحة للاستفسار عبر النموذج وواتساب.',
      faqs: [
        { q: 'هل تبيعون قوائم عملاء محتملين؟', a: 'لا. لا نبيع قوائم جهات اتصال ولا نشتريها. يستهدف التواصل حسابات محددة ويلتزم بقواعد المنصات وقوانين الخصوصية.' },
        { q: 'كيف تحددون العميل المحتمل المؤهل؟', a: 'نحدده معك، عادةً حسب القطاع ونوع الشركة والموقع والحاجة والإطار الزمني، حتى نقيس الاستفسارات التي يريدها فريق مبيعاتك فعلاً.' },
        { q: 'هل تناسب هذه الخدمة المصنّعين؟', a: 'نعم. يستفيد المصنّعون والموردون الصناعيون كثيراً من صفحات قدرات واضحة ومحتوى جاهز للتصدير، كما في عملنا مع TAKO.' },
        { q: 'متى تبدأ الاستفسارات بالوصول؟', a: 'يختلف ذلك حسب السوق ودورة البيع. قد يبدأ التواصل المباشر محادثات أسرع، بينما يُبنى أثر المحتوى وتحسين البحث على مدى أطول.' }
      ]
    }
  },
  {
    slug: 'digital-marketing-strategy',
    icon: 'compass',
    group: 'strategy',
    work: 'tako-digital-marketing',
    articles: ['how-to-build-digital-marketing-strategy', 'why-every-business-needs-marketing-strategy', 'digital-marketing-strategies-2027'],
    related: ['marketing-analytics', 'branding-and-brand-strategy', 'seo'],
    en: {
      name: 'Digital Marketing Strategy',
      short: 'A practical plan that links your business goals to the right channels, budget, content and measures, so every activity has a reason.',
      metaTitle: 'Digital Marketing Strategy and Planning | NAFEER DIGITAL',
      metaDesc: 'Digital marketing strategy from NAFEER DIGITAL: goals, audiences, positioning, channel choices, budgets, a 90-day action plan and measurement framework for growing businesses.',
      what: [
        'A digital marketing strategy decides what you will do online, for whom and why, before money and time are spent. It connects your business goals with the audiences you want, the message that will reach them and the channels worth using.',
        'Our strategies are written to be used. Instead of a long report, you get clear priorities, a realistic action plan for the next few months and a simple way to tell whether it is working.'
      ],
      problems: [
        'You are doing a bit of everything online, without knowing what matters most.',
        'Different freelancers or agencies handle different channels, with no shared plan.',
        'You are entering a new market or launching a new service.',
        'It is hard to justify marketing spend because results are not measured clearly.'
      ],
      deliver: [
        { t: 'Goals and measures', d: 'Business goals translated into a small number of marketing measures that matter.' },
        { t: 'Audience and positioning', d: 'Who you are targeting, what they need and why they should choose you.' },
        { t: 'Channel plan', d: 'Which channels to use, in what order, with an indicative budget split and reasoning.' },
        { t: '90-day action plan', d: 'Specific tasks, owners and timings for the first quarter.' },
        { t: 'Measurement framework', d: 'What to track, where to see it and when to review it.' }
      ],
      benefits: [
        { t: 'Focus', d: 'Effort goes to the few activities most likely to move the business.' },
        { t: 'Alignment', d: 'Your team, suppliers and agencies follow one plan.' },
        { t: 'Better use of budget', d: 'Spend is tied to goals and reviewed against evidence.' },
        { t: 'Confidence', d: 'You know why each activity exists and when to change course.' }
      ],
      process: [
        { t: 'Discovery', d: 'Workshops or calls about the business, customers, competitors and resources.' },
        { t: 'Analysis', d: 'We review your current channels, data and market.' },
        { t: 'Strategy', d: 'We present the plan, discuss it with you and refine it.' },
        { t: 'Activation', d: 'We help you execute, or hand over to your team with a clear brief.' }
      ],
      exampleNote: 'A content-led plan for manufacturers looking for overseas buyers, combining search, LinkedIn and outreach steps with a 90-day plan and monthly measures.',
      faqs: [
        { q: 'Do you only write the strategy, or also execute it?', a: 'Both are possible. Some clients use the strategy with their own team, while others ask us to deliver part or all of the plan.' },
        { q: 'How long does a strategy take?', a: 'For most small and mid-sized businesses, a focused strategy takes a few weeks from first call to final plan, depending on access to information and people.' },
        { q: 'What information do you need?', a: 'Your goals, a picture of your customers and offer, any existing marketing data and access to the people who make decisions.' },
        { q: 'Is strategy worth it for a small business?', a: 'Often more so, because small teams cannot afford to spread effort thinly. A compact plan helps you choose what not to do.' }
      ]
    },
    ar: {
      name: 'استراتيجية التسويق الرقمي',
      short: 'خطة عملية تربط أهداف نشاطك بالقنوات والميزانية والمحتوى والمقاييس المناسبة، ليكون لكل نشاط سبب واضح.',
      metaTitle: 'استراتيجية التسويق الرقمي والتخطيط | نفير الرقمي',
      metaDesc: 'استراتيجية التسويق الرقمي من نفير الرقمي: الأهداف، والجمهور، والتموضع، واختيار القنوات، والميزانيات، وخطة عمل لتسعين يوماً، وإطار قياس للأنشطة النامية.',
      what: [
        'تحدد استراتيجية التسويق الرقمي ما ستفعله عبر الإنترنت، ولمن، ولماذا، قبل إنفاق المال والوقت. وتربط أهداف نشاطك بالجمهور الذي تريده، والرسالة التي تصل إليه، والقنوات التي تستحق الاستخدام.',
        'نكتب استراتيجياتنا لتُستخدم. فبدلاً من تقرير طويل، تحصل على أولويات واضحة، وخطة عمل واقعية للأشهر القليلة القادمة، وطريقة بسيطة لمعرفة هل تنجح الخطة.'
      ],
      problems: [
        'تفعل قليلاً من كل شيء عبر الإنترنت دون أن تعرف الأهم.',
        'يتولى مستقلون أو وكالات مختلفة قنوات مختلفة دون خطة مشتركة.',
        'تدخل سوقاً جديدة أو تطلق خدمة جديدة.',
        'يصعب تبرير الإنفاق التسويقي لأن النتائج لا تُقاس بوضوح.'
      ],
      deliver: [
        { t: 'الأهداف والمقاييس', d: 'أهداف النشاط مترجمة إلى عدد قليل من المقاييس التسويقية المهمة.' },
        { t: 'الجمهور والتموضع', d: 'من تستهدف، وما الذي يحتاجه، ولماذا يختارك.' },
        { t: 'خطة القنوات', d: 'القنوات التي تُستخدم وترتيبها، مع توزيع تقريبي للميزانية ومبرراته.' },
        { t: 'خطة عمل لتسعين يوماً', d: 'مهام محددة ومسؤولون ومواعيد للربع الأول.' },
        { t: 'إطار القياس', d: 'ما الذي يُتتبع، وأين يُرى، ومتى يُراجع.' }
      ],
      benefits: [
        { t: 'التركيز', d: 'يذهب الجهد إلى الأنشطة القليلة الأكثر قدرة على تحريك النشاط.' },
        { t: 'الانسجام', d: 'يتبع فريقك ومورّدوك ووكالاتك خطة واحدة.' },
        { t: 'استخدام أفضل للميزانية', d: 'يرتبط الإنفاق بالأهداف ويُراجع وفق الأدلة.' },
        { t: 'الثقة', d: 'تعرف سبب كل نشاط ومتى يجب تغيير المسار.' }
      ],
      process: [
        { t: 'الاستكشاف', d: 'جلسات أو مكالمات عن النشاط والعملاء والمنافسين والموارد.' },
        { t: 'التحليل', d: 'نراجع قنواتك الحالية وبياناتك وسوقك.' },
        { t: 'الاستراتيجية', d: 'نعرض الخطة ونناقشها معك ونحسّنها.' },
        { t: 'التفعيل', d: 'نساعدك في التنفيذ، أو نسلّمها لفريقك مع موجز واضح.' }
      ],
      exampleNote: 'خطة قائمة على المحتوى للمصنّعين الباحثين عن مشترين دوليين، تجمع خطوات البحث ولينكدإن والتواصل المباشر مع خطة لتسعين يوماً ومقاييس شهرية.',
      faqs: [
        { q: 'هل تكتبون الاستراتيجية فقط أم تنفذونها أيضاً؟', a: 'كلاهما ممكن. بعض العملاء يستخدمون الاستراتيجية مع فريقهم، وآخرون يطلبون منا تنفيذ جزء من الخطة أو كلها.' },
        { q: 'كم تستغرق إعداد الاستراتيجية؟', a: 'لمعظم الأنشطة الصغيرة والمتوسطة، تستغرق الاستراتيجية المركّزة بضعة أسابيع من أول مكالمة حتى الخطة النهائية، بحسب توفر المعلومات والأشخاص.' },
        { q: 'ما المعلومات التي تحتاجونها؟', a: 'أهدافك، وصورة عن عملائك وعرضك، وأي بيانات تسويقية متوفرة، والوصول إلى أصحاب القرار.' },
        { q: 'هل تستحق الاستراتيجية العناء لنشاط صغير؟', a: 'غالباً أكثر من غيره، لأن الفرق الصغيرة لا تحتمل تشتيت الجهد. والخطة المختصرة تساعدك على تحديد ما لا يجب فعله.' }
      ]
    }
  },
  {
    slug: 'marketing-analytics',
    icon: 'chart',
    group: 'strategy',
    work: null,
    articles: ['data-analytics-marketing-performance', 'how-to-build-digital-marketing-strategy'],
    related: ['digital-marketing-strategy', 'google-ads', 'technical-seo'],
    en: {
      name: 'Marketing Analytics and Reporting',
      short: 'Tracking and reports you can trust, showing which channels bring enquiries and where to invest next.',
      metaTitle: 'Marketing Analytics, GA4 Setup and Reporting | NAFEER DIGITAL',
      metaDesc: 'Marketing analytics from NAFEER DIGITAL: GA4 and Search Console setup, conversion tracking for forms, calls and WhatsApp, dashboards and plain-language monthly reporting.',
      what: [
        'Marketing analytics is setting up the right tracking, collecting reliable data and turning it into decisions. Most businesses already have some data. The problem is that it is incomplete, untrusted or never reviewed.',
        'We set up tools such as Google Analytics 4, Google Search Console and Tag Manager properly, define the actions that matter to you, such as forms, calls and WhatsApp clicks, and report in plain language with clear recommendations.'
      ],
      problems: [
        'You have Google Analytics, but nobody trusts or reads the numbers.',
        'WhatsApp clicks, calls and form submissions are not tracked as conversions.',
        'Every channel reports success, but sales do not reflect it.',
        'Reports are long, technical and do not lead to decisions.'
      ],
      deliver: [
        { t: 'Tracking audit', d: 'A review of your current analytics, tags and conversions, with a list of gaps and errors.' },
        { t: 'GA4 and Search Console setup', d: 'Correct configuration, key events and links between tools.' },
        { t: 'Conversion tracking', d: 'Forms, calls and WhatsApp clicks tracked consistently, with consent requirements in mind.' },
        { t: 'Dashboards', d: 'A simple dashboard, for example in Looker Studio, showing the measures you agreed.' },
        { t: 'Monthly insight', d: 'A short written summary of what changed, why it might have changed and what to do next.' }
      ],
      benefits: [
        { t: 'Numbers you can trust', d: 'Clean setup means fewer arguments about the data.' },
        { t: 'Better budget decisions', d: 'See which channels and pages bring enquiries.' },
        { t: 'Less time in reports', d: 'Key measures in one place, explained clearly.' },
        { t: 'Honest attribution', d: 'We explain what the data can and cannot tell you.' }
      ],
      process: [
        { t: 'Audit', d: 'We review your tools, tags and current reports.' },
        { t: 'Define', d: 'We agree the measures that reflect your business goals.' },
        { t: 'Implement', d: 'We set up tracking and dashboards and test them.' },
        { t: 'Report', d: 'We provide regular summaries and recommendations.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'Can you track WhatsApp enquiries?', a: 'We can track clicks on WhatsApp buttons and links as conversion events. What happens inside the WhatsApp conversation itself is not visible to web analytics, so we suggest a simple way for your team to record outcomes.' },
        { q: 'Do you need full access to our accounts?', a: 'We need enough access to configure and review the tools. You keep ownership and can remove our access whenever you choose.' },
        { q: 'What is attribution?', a: 'Attribution is how credit for a conversion is shared between channels. Every model is an estimate, so we compare it with what your sales team sees.' },
        { q: 'How often will we receive reports?', a: 'Usually monthly, with a dashboard you can check at any time. The format is agreed at the start.' }
      ]
    },
    ar: {
      name: 'تحليلات التسويق والتقارير',
      short: 'تتبع وتقارير يمكنك الوثوق بها، توضح أي القنوات تجلب الاستفسارات وأين تستثمر بعد ذلك.',
      metaTitle: 'تحليلات التسويق وإعداد GA4 والتقارير | نفير الرقمي',
      metaDesc: 'تحليلات التسويق من نفير الرقمي: إعداد GA4 وSearch Console، وتتبع التحويلات للنماذج والاتصالات وواتساب، ولوحات بيانات، وتقارير شهرية بلغة واضحة.',
      what: [
        'تحليلات التسويق هي إعداد التتبع الصحيح، وجمع بيانات موثوقة، وتحويلها إلى قرارات. معظم الأنشطة تملك بعض البيانات، لكن المشكلة أنها ناقصة أو غير موثوقة أو لا تُراجع أبداً.',
        'نعدّ أدوات مثل GA4 وSearch Console وTag Manager بشكل صحيح، ونحدد الإجراءات المهمة لك كالنماذج والاتصالات ونقرات واتساب، ونقدّم تقارير بلغة واضحة مع توصيات محددة.'
      ],
      problems: [
        'لديك أداة تحليلات جوجل، لكن لا أحد يثق بالأرقام أو يقرؤها.',
        'نقرات واتساب والاتصالات وإرسال النماذج لا تُتتبع كتحويلات.',
        'كل قناة تقول إنها ناجحة، لكن المبيعات لا تعكس ذلك.',
        'التقارير طويلة وتقنية ولا تقود إلى قرارات.'
      ],
      deliver: [
        { t: 'تدقيق التتبع', d: 'مراجعة للتحليلات والوسوم والتحويلات الحالية، مع قائمة بالثغرات والأخطاء.' },
        { t: 'إعداد GA4 وSearch Console', d: 'إعداد صحيح للأحداث الأساسية والربط بين الأدوات.' },
        { t: 'تتبع التحويلات', d: 'تتبع متسق للنماذج والاتصالات ونقرات واتساب، مع مراعاة متطلبات الموافقة.' },
        { t: 'لوحات البيانات', d: 'لوحة بسيطة، في Looker Studio مثلاً، تعرض المقاييس المتفق عليها.' },
        { t: 'خلاصة شهرية', d: 'ملخص مكتوب قصير عمّا تغيّر وأسبابه المحتملة وما يجب فعله بعد ذلك.' }
      ],
      benefits: [
        { t: 'أرقام موثوقة', d: 'الإعداد السليم يعني جدلاً أقل حول البيانات.' },
        { t: 'قرارات ميزانية أفضل', d: 'اعرف أي القنوات والصفحات تجلب الاستفسارات.' },
        { t: 'وقت أقل في التقارير', d: 'المقاييس الأساسية في مكان واحد ومشروحة بوضوح.' },
        { t: 'نسب صادق للنتائج', d: 'نشرح ما تستطيع البيانات إخبارك به وما لا تستطيع.' }
      ],
      process: [
        { t: 'التدقيق', d: 'نراجع أدواتك ووسومك وتقاريرك الحالية.' },
        { t: 'التحديد', d: 'نتفق على المقاييس التي تعكس أهداف نشاطك.' },
        { t: 'التنفيذ', d: 'نعدّ التتبع ولوحات البيانات ونختبرها.' },
        { t: 'التقارير', d: 'نقدّم ملخصات وتوصيات منتظمة.' }
      ],
      exampleNote: '',
      faqs: [
        { q: 'هل يمكنكم تتبع استفسارات واتساب؟', a: 'يمكننا تتبع النقرات على أزرار وروابط واتساب كأحداث تحويل. أما ما يجري داخل المحادثة نفسها فلا تراه أدوات تحليل المواقع، لذا نقترح طريقة بسيطة ليسجّل فريقك النتائج.' },
        { q: 'هل تحتاجون إلى صلاحية كاملة على حساباتنا؟', a: 'نحتاج إلى صلاحية كافية لإعداد الأدوات ومراجعتها. تبقى الملكية لك، ويمكنك إلغاء صلاحيتنا متى شئت.' },
        { q: 'ما المقصود بنسب التحويلات؟', a: 'هو طريقة توزيع الفضل في التحويل بين القنوات. وكل نموذج تقديري، لذا نقارنه بما يراه فريق مبيعاتك.' },
        { q: 'كم مرة نتلقى التقارير؟', a: 'عادةً شهرياً، مع لوحة بيانات يمكنك مراجعتها في أي وقت. ونتفق على الشكل في البداية.' }
      ]
    }
  }
];
