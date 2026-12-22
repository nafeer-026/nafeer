/**
 * Answer-first copy for the service pages (EN + AR), applied on top of services.js or the CMS.
 *   answer:  40–60 word direct answer to "What is it and who is it for?", shown in the "In short" box.
 *   faqs:    extra questions appended to the service FAQ (skipped when the same question already exists).
 * Honest answers only: no prices, guarantees or invented statistics.
 */
const OUTSIDE = {
  en: { q: 'Do you work with businesses outside Malaysia?', a: 'Yes. We are based in Malaysia and work with businesses worldwide. Most of the work happens online through WhatsApp, email and video calls, and we plan around the markets and languages you sell in.' },
  ar: { q: 'هل تعملون مع أنشطة تجارية خارج ماليزيا؟', a: 'نعم. مقرنا ماليزيا ونعمل مع أنشطة تجارية حول العالم. يجري معظم العمل عبر الإنترنت من خلال واتساب والبريد الإلكتروني ومكالمات الفيديو، ونخطط وفق الأسواق واللغات التي تبيع فيها.' }
};
const COST_A = {
  en: 'It depends on the scope, your markets and how much needs doing. After a short conversation about your goals, we send a written proposal with a clear price, so you know exactly what you are agreeing to before any work starts.',
  ar: 'تعتمد التكلفة على نطاق العمل وأسواقك وحجم ما يحتاج إلى تنفيذ. بعد محادثة قصيرة عن أهدافك، نرسل عرضاً مكتوباً بسعر واضح، لتعرف تماماً ما توافق عليه قبل بدء أي عمل.'
};
const cost = (en, ar) => ({ en: { q: en, a: COST_A.en }, ar: { q: ar, a: COST_A.ar } });
const qa = (enQ, enA, arQ, arA) => ({ en: { q: enQ, a: enA }, ar: { q: arQ, a: arA } });

const AEO = {
  seo: {
    answer: {
      en: 'SEO (search engine optimisation) is the work of making your website easier for search engines to understand and more useful to visitors, so it appears when customers search for what you offer. It suits businesses that want steady enquiries from Google over time, rather than paying for every visit.',
      ar: 'تحسين محركات البحث هو العمل الذي يجعل موقعك أسهل فهماً لمحركات البحث وأكثر فائدة للزوار، ليظهر عندما يبحث العملاء عمّا تقدمه، ويعتمد على محتوى مفيد وأساس تقني سليم. ويناسب الأنشطة التجارية التي تريد استفسارات مستمرة من جوجل مع الوقت، بدلاً من الدفع مقابل كل زيارة.'
    },
    faqs: [cost('How much does SEO cost?', 'كم تكلفة تحسين محركات البحث؟')]
  },
  'technical-seo': {
    answer: {
      en: 'Technical SEO is the part of SEO that checks whether search engines can crawl, index and correctly read your website: structure, canonical tags, redirects, page speed, mobile usability and structured data. It is for businesses with an existing site, especially after a redesign, a migration or an unexplained drop in search traffic.',
      ar: 'تحسين البحث التقني هو الجزء الذي يتحقق من قدرة محركات البحث على الوصول إلى موقعك وفهرسته وقراءته بشكل صحيح: بنية الموقع، والصفحات الأساسية، والتحويلات، وسرعة التحميل، وملاءمة الهاتف، والبيانات المنظمة. ويناسب الأنشطة التي لديها موقع قائم، خاصة بعد إعادة تصميم أو نقل الموقع أو تراجع غير مفسَّر في زيارات البحث.'
    },
    faqs: [qa('Do you offer technical SEO for Arabic and bilingual websites?', 'Yes. We check right-to-left rendering, Arabic URLs, language tags, the links between the English and Arabic versions of each page, and that each language has its own correct metadata. We can write the findings in English or Arabic.',
      'هل تقدّمون تحسين البحث التقني للمواقع العربية وثنائية اللغة؟', 'نعم. نتحقق من عرض الصفحات من اليمين إلى اليسار، وروابط الصفحات العربية، ووسوم اللغة، والربط الصحيح بين النسختين العربية والإنجليزية لكل صفحة، وأن لكل لغة بياناتها التعريفية الصحيحة. ويمكننا كتابة الملاحظات بالعربية أو الإنجليزية.')]
  },
  'local-seo': {
    answer: {
      en: 'Local SEO helps your business appear when people search for a service near them, on Google Maps and in local results. It combines your Google Business Profile, consistent business details and location pages. It is for clinics, shops, trade suppliers and service businesses that serve customers in specific cities or areas.',
      ar: 'تحسين البحث المحلي يساعد نشاطك على الظهور عندما يبحث الناس عن خدمة قريبة منهم، في خرائط جوجل ونتائج البحث المحلية. ويجمع بين ملف نشاطك التجاري على جوجل، وتوحيد بيانات نشاطك، وصفحات خاصة بكل منطقة. ويناسب العيادات والمتاجر والموردين وأنشطة الخدمات التي تخدم مدناً أو مناطق محددة.'
    },
    faqs: [qa('Do you offer local SEO in Arabic?', 'Yes. We can write your business description, posts, service details and location pages in Arabic for Arabic-speaking customers, alongside English versions where you need both.',
      'هل تقدّمون تحسين البحث المحلي باللغة العربية؟', 'نعم. يمكننا كتابة وصف نشاطك ومنشوراته وتفاصيل خدماته وصفحات المناطق بالعربية للعملاء الناطقين بها، إلى جانب النسخ الإنجليزية عندما تحتاج إلى اللغتين.')]
  },
  'content-marketing': {
    answer: {
      en: 'Content marketing is publishing genuinely useful material, such as guides, answers and comparisons, that your customers look for while researching a purchase. It builds search visibility and trust at the same time. It suits businesses with a considered sale, where buyers compare options and ask questions before they contact a supplier.',
      ar: 'تسويق المحتوى هو نشر مواد مفيدة فعلاً، كالأدلة والإجابات والمقارنات، يبحث عنها عملاؤك أثناء دراسة قرار الشراء. وهو يبني الظهور في البحث والثقة في الوقت نفسه. ويناسب الأنشطة التي يقارن عملاؤها بين الخيارات ويطرحون الأسئلة قبل التواصل مع المورّد، مثل الموردين وشركات الخدمات المهنية.'
    },
    faqs: [cost('How much does content marketing cost?', 'كم تكلفة تسويق المحتوى؟')]
  },
  'social-media-marketing': {
    answer: {
      en: 'Social media marketing is planning, creating and managing content on platforms such as LinkedIn, Instagram, Facebook and TikTok so the right people recognise your brand and know how to reach you. It is for businesses whose customers spend time on those platforms and who want a consistent, professional presence there.',
      ar: 'التسويق عبر وسائل التواصل الاجتماعي هو تخطيط المحتوى وإنتاجه وإدارته على منصات مثل LinkedIn وInstagram وFacebook وTikTok، ليتعرّف الأشخاص المناسبون على علامتك ويعرفوا كيف يصلون إليك. ويناسب الأنشطة التي يقضي عملاؤها وقتهم على هذه المنصات، وتريد حضوراً احترافياً ومنتظماً فيها.'
    },
    faqs: [cost('How much does social media marketing cost?', 'كم تكلفة التسويق عبر وسائل التواصل الاجتماعي؟')]
  },
  'email-marketing': {
    answer: {
      en: 'Email marketing is sending useful messages to people who have agreed to hear from you, such as welcome series, enquiry follow-ups and customer updates. It is one of the few channels you own outright. It suits businesses with returning customers, longer sales cycles or a growing list of subscribers and leads.',
      ar: 'التسويق عبر البريد الإلكتروني هو إرسال رسائل مفيدة لأشخاص وافقوا على التواصل معهم، مثل سلسلة الترحيب ومتابعة الاستفسارات وتحديثات العملاء. وهو من القنوات القليلة التي تملكها بالكامل. ويناسب الأنشطة التي لديها عملاء متكررون، أو دورة بيع طويلة، أو قائمة متنامية من المشتركين والعملاء المحتملين.'
    },
    faqs: [cost('How much does email marketing cost?', 'كم تكلفة التسويق عبر البريد الإلكتروني؟')]
  },
  'website-design-development': {
    answer: {
      en: 'Website design and development is planning, designing and building a website or landing page that explains your offer clearly, loads quickly on a phone and makes it easy to contact you. It is for new businesses, companies whose current site looks dated or brings few enquiries, and brands that need an English and Arabic site.',
      ar: 'تصميم المواقع وتطويرها هو تخطيط موقع أو صفحة هبوط وتصميمها وبناؤها، بحيث توضّح عرضك بسرعة، وتعمل جيداً على الهاتف، وتسهّل التواصل معك. ويناسب الأنشطة الجديدة، والشركات التي يبدو موقعها الحالي قديماً أو لا يجلب استفسارات كافية، والعلامات التي تحتاج إلى موقع بالعربية والإنجليزية.'
    },
    faqs: [cost('How much does a website cost?', 'كم تكلفة تصميم الموقع؟')]
  },
  'branding-and-brand-strategy': {
    answer: {
      en: 'Branding and brand strategy define who you serve, what makes you different and how you express it in words and visuals, then turn that into a consistent identity and guidelines. It is for new businesses, companies entering new markets and brands whose message or look has become inconsistent across channels.',
      ar: 'تحدد الهوية التجارية واستراتيجية العلامة من تخدم، وما الذي يميزك، وكيف تعبّر عن ذلك بالكلمات والصور، ثم تحوّلان ذلك إلى هوية متسقة ودليل استخدام واضح. وتناسب الأنشطة الجديدة، والشركات التي تدخل أسواقاً جديدة، والعلامات التي أصبحت رسالتها أو مظهرها غير متسقين عبر القنوات.'
    },
    faqs: [cost('How much does a branding project cost?', 'كم تكلفة مشروع الهوية التجارية؟')]
  },
  'ppc-advertising': {
    answer: {
      en: 'PPC (pay-per-click) advertising places paid ads on platforms such as Google, Meta and LinkedIn, and you pay when people click or engage. It can bring visibility quickly, but only while the budget runs. It suits businesses that need enquiries soon, want to test an offer or a market, or are supporting a launch.',
      ar: 'تضع إعلانات الدفع مقابل النقرة إعلانات مدفوعة على منصات مثل جوجل وMeta ولينكدإن، وتدفع عندما ينقر الناس أو يتفاعلون. يمكنها أن تمنحك ظهوراً سريعاً، لكن فقط ما دامت الميزانية مستمرة. وتناسب الأنشطة التي تحتاج إلى استفسارات قريبة، أو تريد اختبار عرض أو سوق، أو تدعم إطلاقاً جديداً.'
    },
    faqs: [qa('Can you run ads in Arabic?', 'Yes. We write Arabic ad copy for Arabic-speaking audiences and pair it with Arabic landing pages, so the message stays consistent from the ad to the enquiry.',
      'هل يمكنكم تشغيل إعلانات باللغة العربية؟', 'نعم. نكتب نصوص الإعلانات العربية للجمهور الناطق بالعربية، ونربطها بصفحات هبوط عربية، لتبقى الرسالة متسقة من الإعلان حتى الاستفسار.')]
  },
  'google-ads': {
    answer: {
      en: 'Google Ads management is planning, building and improving paid campaigns that show your business when people search Google for specific terms. Because searchers are already looking for something, it can reach buyers directly. It is for businesses with clear search demand for their services and a landing page ready to turn visitors into enquiries.',
      ar: 'إدارة إعلانات جوجل هي تخطيط حملات مدفوعة وبناؤها وتحسينها، ليظهر نشاطك عندما يبحث الناس في جوجل عن عبارات محددة. ولأن الباحث يبحث بالفعل عن شيء ما، يمكنها الوصول إلى المشترين مباشرة. وتناسب الأنشطة التي يوجد طلب واضح على خدماتها في البحث، ولديها صفحة هبوط جاهزة لتحويل الزوار إلى استفسارات.'
    },
    faqs: [qa('Can you run Google Ads campaigns in Arabic?', 'Yes. We build Arabic keyword lists and ad copy based on how Arabic speakers actually search, and send that traffic to Arabic landing pages rather than English ones.',
      'هل يمكنكم تشغيل حملات إعلانات جوجل باللغة العربية؟', 'نعم. نبني قوائم كلمات ونصوص إعلانات عربية وفق طريقة بحث الناطقين بالعربية فعلاً، ونوجّه هذه الزيارات إلى صفحات هبوط عربية لا إنجليزية.')]
  },
  'b2b-lead-generation': {
    answer: {
      en: 'B2B lead generation is attracting and qualifying business buyers, such as procurement managers, distributors and technical teams, through content, search, LinkedIn and targeted outreach. It is for manufacturers, suppliers and service firms that sell to other companies, where several people are involved and the decision needs more information and time.',
      ar: 'توليد العملاء المحتملين بين الشركات هو جذب المشترين من الشركات وتأهيلهم، مثل مديري المشتريات والموزعين والفرق الفنية، عبر المحتوى والبحث ولينكدإن والتواصل الموجّه. ويناسب المصنّعين والموردين وشركات الخدمات التي تبيع لشركات أخرى، حيث يشارك في الشراء عدة أشخاص ويحتاج القرار إلى معلومات أكثر ووقت أطول.'
    },
    faqs: [qa('Can you reach Arabic-speaking buyers?', 'Yes. We prepare Arabic content, outreach messages and landing pages for buyers in Arabic-speaking markets, alongside English versions for international buyers.',
      'هل يمكنكم الوصول إلى المشترين الناطقين بالعربية؟', 'نعم. نعدّ محتوى ورسائل تواصل وصفحات هبوط عربية للمشترين في الأسواق الناطقة بالعربية، إلى جانب نسخ إنجليزية للمشترين الدوليين.')]
  },
  'digital-marketing-strategy': {
    answer: {
      en: 'A digital marketing strategy is a written plan that decides what you will do online, for whom and why, before money and time are spent. It links your business goals to audiences, messages, channels and measures. It is for businesses starting out online, entering new markets or unsure where their marketing budget should go.',
      ar: 'استراتيجية التسويق الرقمي خطة مكتوبة تحدد ما ستفعله عبر الإنترنت، ولمن، ولماذا، قبل إنفاق المال والوقت. وتربط أهداف نشاطك بالجمهور والرسائل والقنوات ومؤشرات القياس. وتناسب الأنشطة التي تبدأ حضورها الرقمي، أو تدخل أسواقاً جديدة، أو لا تعرف أين يجب أن تذهب ميزانيتها التسويقية.'
    },
    faqs: [qa('Do you write strategies in Arabic?', 'Yes. We can deliver the strategy in Arabic, English or both, and plan separately for Arabic-speaking and English-speaking audiences where they behave differently.',
      'هل تكتبون الاستراتيجية باللغة العربية؟', 'نعم. يمكننا تسليم الاستراتيجية بالعربية أو الإنجليزية أو باللغتين، والتخطيط لكل من الجمهور الناطق بالعربية والناطق بالإنجليزية على حدة عندما يختلف سلوكهما.')]
  },
  'marketing-analytics': {
    answer: {
      en: 'Marketing analytics and reporting is setting up reliable tracking, such as GA4 and conversion events, and turning the data into clear decisions. It shows which channels bring enquiries and which do not. It is for businesses that spend on marketing but cannot say with confidence what is working, or whose data is incomplete.',
      ar: 'تحليلات التسويق والتقارير هي إعداد تتبع موثوق، مثل GA4 وأحداث التحويل، وتحويل البيانات إلى قرارات واضحة. وتبيّن القنوات التي تجلب الاستفسارات والقنوات التي لا تجلبها. وتناسب الأنشطة التي تنفق على التسويق ولا تستطيع أن تحدد بثقة ما الذي ينجح، أو تكون بياناتها ناقصة.'
    },
    faqs: [qa('Can you write reports in Arabic?', 'Yes. Reports and dashboard notes can be written in Arabic or English, and we can track Arabic and English pages separately so you can compare them.',
      'هل يمكنكم كتابة التقارير بالعربية؟', 'نعم. يمكن كتابة التقارير وملاحظات لوحة المتابعة بالعربية أو الإنجليزية، ويمكننا تتبع الصفحات العربية والإنجليزية كلٌّ على حدة لتقارن بينها.')]
  }
};

/** Service FAQs plus the extra answer-first questions (max 6, no duplicates). */
function serviceFaqs(slug, l, faqs) {
  const x = AEO[slug];
  const extra = [...((x && x.faqs) || []).map(f => f[l]), OUTSIDE[l]];
  const seen = new Set(faqs.map(f => f.q.trim()));
  const out = faqs.slice();
  for (const f of extra) if (out.length < 6 && !seen.has(f.q)) { out.push(f); seen.add(f.q); }
  return out;
}
const serviceAnswer = (slug, l) => (AEO[slug] && AEO[slug].answer[l]) || null;
const ANSWER_LABEL = { en: 'In short: what it is and who it is for', ar: 'باختصار: ما هي ولمن تناسب' };

module.exports = { AEO, serviceFaqs, serviceAnswer, ANSWER_LABEL };
