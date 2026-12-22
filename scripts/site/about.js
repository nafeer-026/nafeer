/**
 * About page copy (EN + AR), the founder, social profiles and the IndexNow key.
 * Used by scripts/build_site.js for the About page, Organization/Person schema, blog bylines and llms.txt.
 * Facts only: no invented numbers, clients, awards, years or reviews.
 */

// TO CONFIRM with owner: founder's name (English and Arabic spelling) and title as shown on the site and in schema.
const FOUNDER = {
  name: 'Mohamed Alhadi Ibrahim Alneel',
  role: 'Founder',
  nameAr: 'محمد الهادي إبراهيم النيل', // TO CONFIRM with owner: Arabic spelling of the name
  roleAr: 'المؤسس'
};

// Add social profile URLs here (LinkedIn company page, Instagram, Facebook, Google Business Profile...).
// They are output as Organization "sameAs" on every page. Leave empty until the profiles are live.
const SAME_AS = [];

// IndexNow key: served at /<key>.txt (written by the build). Ping Bing/IndexNow after deploy with this key.
const INDEXNOW_KEY = '994df28f950329cce47b1f44906d49cc';

const ABOUT = {
  en: {
    nav: 'About',
    metaTitle: 'About NAFEER DIGITAL | Digital Marketing Agency in Malaysia',
    metaDesc: 'NAFEER DIGITAL is a digital marketing agency based in Malaysia, serving businesses worldwide in English and Arabic. Who we are, how we work and what we value.',
    h1: 'About NAFEER DIGITAL',
    lead: 'NAFEER DIGITAL is a digital marketing agency based in Malaysia, serving businesses worldwide in English and Arabic.',
    whoTitle: 'Who we are',
    who: [
      'We are a focused digital marketing team. We design websites, improve search visibility, create content and run campaigns for businesses that want the right customers to find them, trust them and get in touch.',
      'We work in English and Arabic. Each language gets its own pages, its own wording and correct right-to-left layouts where needed, so Arabic-speaking and English-speaking customers both read something written for them.',
      'Most of our work happens online, through WhatsApp, email and video calls, so we can work with businesses in Malaysia and in other countries in the same way.'
    ],
    servicesTitle: 'What we do',
    servicesLead: 'Thirteen services across search, content, web, campaigns and measurement. Use one, or combine them into one plan.',
    howTitle: 'How we work',
    howLead: 'Every project follows the same clear steps, so you always know what happens next.',
    valuesTitle: 'What we value',
    values: [
      { i: 'compass', t: 'Strategy before tactics', d: 'We start with your customers and your commercial goals, then choose the channels that serve them. If something is not worth doing, we say so.' },
      { i: 'eye', t: 'Honest measurement', d: 'We track the actions that matter, such as enquiries and calls, and report them in plain language. Accounts and data stay in your name.' },
      { i: 'shield', t: 'No fake promises', d: 'No guaranteed rankings, no invented statistics and no fake reviews. We commit to careful work that follows platform guidelines.' },
      { i: 'lang', t: 'Bilingual by design', d: 'English and Arabic are planned from the start, not added later through machine translation.' }
    ],
    founderTitle: 'Founder',
    founderText: 'founded NAFEER DIGITAL and leads its work. When you contact us, you speak with the people who do the work, in English or Arabic.',
    faqTitle: 'About NAFEER DIGITAL: common questions',
    faqs: [
      { q: 'What is NAFEER DIGITAL?', a: 'NAFEER DIGITAL is a digital marketing agency based in Malaysia. We design websites, improve search visibility, create content, manage social media and email marketing, run paid campaigns, generate B2B leads and set up marketing analytics, in English and Arabic.' },
      { q: 'Where is NAFEER DIGITAL based?', a: 'We are based in Malaysia and work with businesses worldwide. Most collaboration happens online through WhatsApp, email and video calls.' },
      { q: 'Who founded NAFEER DIGITAL?', a: 'NAFEER DIGITAL was founded by Mohamed Alhadi Ibrahim Alneel, who leads the agency’s work.' },
      { q: 'Which languages do you work in?', a: 'English and Arabic. We plan, write and build in both languages, with proper right-to-left layouts for Arabic.' }
    ],
    strip: 'NAFEER DIGITAL is a digital marketing agency based in Malaysia, serving businesses worldwide in English and Arabic.',
    stripEyebrow: 'About NAFEER DIGITAL',
    stripLink: 'More about us',
    authorRole: 'Founder, NAFEER DIGITAL',
    authorBio: 'Mohamed Alhadi Ibrahim Alneel is the founder of NAFEER DIGITAL, a digital marketing agency based in Malaysia that works in English and Arabic. Articles are written and reviewed with the NAFEER DIGITAL team. We cite official documentation where we rely on it and do not publish invented statistics or client results.',
    aboutLink: 'About NAFEER DIGITAL'
  },
  ar: {
    nav: 'من نحن',
    metaTitle: 'من نحن | نفير الرقمي، وكالة تسويق رقمي في ماليزيا',
    metaDesc: 'نفير الرقمي وكالة تسويق رقمي مقرها ماليزيا، تخدم الأنشطة التجارية حول العالم بالعربية والإنجليزية. تعرّف على من نحن وكيف نعمل وما نؤمن به.',
    h1: 'من نحن',
    lead: 'نفير الرقمي وكالة تسويق رقمي مقرها ماليزيا، تخدم الأنشطة التجارية حول العالم بالعربية والإنجليزية.',
    whoTitle: 'من نحن',
    who: [
      'نحن فريق تسويق رقمي مركّز. نصمم المواقع، ونحسّن الظهور في محركات البحث، وننتج المحتوى، وننفذ الحملات للأنشطة التجارية التي تريد أن يجدها العملاء المناسبون ويثقوا بها ويتواصلوا معها.',
      'نعمل بالعربية والإنجليزية. لكل لغة صفحاتها الخاصة وصياغتها الخاصة، مع اتجاه صحيح من اليمين إلى اليسار حيث يلزم، ليقرأ العميل العربي والعميل الناطق بالإنجليزية محتوى كُتب له.',
      'يجري معظم عملنا عبر الإنترنت من خلال واتساب والبريد الإلكتروني ومكالمات الفيديو، لذا نعمل مع الأنشطة في ماليزيا وفي الدول الأخرى بالطريقة نفسها.'
    ],
    servicesTitle: 'ماذا نقدم',
    servicesLead: 'ثلاث عشرة خدمة في البحث والمحتوى والمواقع والحملات والقياس. استخدم خدمة واحدة، أو اجمعها في خطة واحدة.',
    howTitle: 'طريقة عملنا',
    howLead: 'يمر كل مشروع بالمراحل الواضحة نفسها، لتعرف دائماً ما الخطوة التالية.',
    valuesTitle: 'ما نؤمن به',
    values: [
      { i: 'compass', t: 'الاستراتيجية قبل التنفيذ', d: 'نبدأ بعملائك وأهدافك التجارية، ثم نختار القنوات التي تخدمها. وإن كان أمر ما لا يستحق العناء، نقول ذلك بوضوح.' },
      { i: 'eye', t: 'قياس صادق', d: 'نتتبع الإجراءات المهمة مثل الاستفسارات والمكالمات، ونعرضها في تقارير بلغة واضحة. وتبقى الحسابات والبيانات باسمك.' },
      { i: 'shield', t: 'لا وعود زائفة', d: 'لا ضمانات للترتيب، ولا إحصاءات مختلقة، ولا تقييمات مزيفة. نلتزم بعمل دقيق يتبع إرشادات المنصات.' },
      { i: 'lang', t: 'ثنائية اللغة منذ البداية', d: 'نخطط للعربية والإنجليزية من أول يوم، ولا نضيف لغة لاحقاً بترجمة آلية.' }
    ],
    founderTitle: 'المؤسس',
    founderText: 'أسّس نفير الرقمي ويقود أعمالها. وعندما تتواصل معنا، تتحدث مع من ينفذون العمل بأنفسهم، بالعربية أو الإنجليزية.',
    faqTitle: 'أسئلة شائعة عن نفير الرقمي',
    faqs: [
      { q: 'ما هي نفير الرقمي؟', a: 'نفير الرقمي وكالة تسويق رقمي مقرها ماليزيا. نصمم المواقع، ونحسّن الظهور في محركات البحث، وننتج المحتوى، وندير التسويق عبر وسائل التواصل والبريد الإلكتروني، وننفذ الحملات المدفوعة، ونولّد العملاء المحتملين بين الشركات، ونعدّ تحليلات التسويق، بالعربية والإنجليزية.' },
      { q: 'أين مقر نفير الرقمي؟', a: 'مقرنا ماليزيا ونعمل مع أنشطة تجارية حول العالم. يجري معظم التعاون عبر الإنترنت من خلال واتساب والبريد الإلكتروني ومكالمات الفيديو.' },
      { q: 'من أسّس نفير الرقمي؟', a: 'أسّس نفير الرقمي محمد الهادي إبراهيم النيل، وهو يقود أعمال الوكالة.' },
      { q: 'ما اللغات التي تعملون بها؟', a: 'العربية والإنجليزية. نخطط ونكتب ونبني باللغتين، مع اتجاه صحيح من اليمين إلى اليسار للصفحات العربية.' }
    ],
    strip: 'نفير الرقمي وكالة تسويق رقمي مقرها ماليزيا، تخدم الأنشطة التجارية حول العالم بالعربية والإنجليزية.',
    stripEyebrow: 'عن نفير الرقمي',
    stripLink: 'المزيد عنا',
    authorRole: 'مؤسس نفير الرقمي',
    authorBio: 'محمد الهادي إبراهيم النيل مؤسس نفير الرقمي، وهي وكالة تسويق رقمي مقرها ماليزيا تعمل بالعربية والإنجليزية. تُكتب المقالات وتُراجع مع فريق نفير الرقمي. نستشهد بالوثائق الرسمية حيث نعتمد عليها، ولا ننشر إحصاءات أو نتائج عملاء مختلقة.',
    aboutLink: 'عن نفير الرقمي'
  }
};

module.exports = { FOUNDER, SAME_AS, INDEXNOW_KEY, ABOUT };
