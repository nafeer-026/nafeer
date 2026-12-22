/**
 * About page copy (EN + AR), the founder, social profiles and the IndexNow key.
 * Used by scripts/build_site.js for the About page, Organization/Person schema, blog bylines and llms.txt.
 * Facts only: no invented numbers, clients, awards, years or reviews.
 */

// Founder, confirmed by the owner (2026-12-22). nameAr/roleAr are the Arabic forms used on /ar/ pages.
const FOUNDER = {
  name: 'Mohamed Alhadi Ibrahim Alneel',
  role: 'Founder, NAFEER DIGITAL',
  jobTitle: 'Founder',
  description: 'Founder of NAFEER DIGITAL, with a background in business administration and practical experience in digital marketing, SEO, social media management, website design and development, and lead generation.',
  nameAr: 'محمد الهادي إبراهيم النيل',
  roleAr: 'مؤسس نفير الرقمي'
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
    metaDesc: 'NAFEER DIGITAL is a digital marketing and technology agency founded by Mohamed Alhadi Ibrahim Alneel, helping businesses worldwide grow, compete and succeed.',
    // Owner's text, verbatim (2026-12-22). **bold**; [[service-slug|text]] links a service page.
    h1: 'About NAFEER DIGITAL',
    tagline: 'Your Growth Is Our Mission. Your Success Is Our Passion.',
    body: [
      'NAFEER DIGITAL is a digital marketing and technology agency founded by **Mohamed Alhadi Ibrahim Alneel**, with a vision to help businesses worldwide grow, compete, and succeed in an increasingly digital world.',
      'Driven by a passion for digital marketing, business development, technology, and entrepreneurship, Mohamed established NAFEER DIGITAL to provide businesses with innovative, practical, and results-driven digital solutions.',
      'With a background in business administration and practical experience in digital marketing, SEO, social media management, website design and development, and lead generation, the agency focuses on combining creativity, technology, data, and strategic thinking to address real business challenges.',
      'NAFEER DIGITAL offers a comprehensive range of services, including [[digital-marketing-strategy|digital marketing strategy]], [[website-design-development|website design and development]], [[seo|search engine optimisation (SEO)]], [[social-media-marketing|social media marketing]], [[content-marketing|content creation]], [[b2b-lead-generation|lead generation]], marketing automation, and performance optimisation.',
      'Our goal is to support startups, small businesses, and established organisations in building strong digital identities, reaching the right audiences, generating opportunities, and achieving sustainable growth.',
      'We believe that every business has the potential to grow with the right strategy, technology, and direction. That belief drives everything we do.'
    ],
    closing: "At NAFEER DIGITAL, we don't just help businesses become visible online. We help them move forward, create opportunities, and grow with confidence.",
    faqTitle: 'About NAFEER DIGITAL: common questions',
    faqs: [
      { q: 'What is NAFEER DIGITAL?', a: 'NAFEER DIGITAL is a digital marketing and technology agency based in Malaysia. We design websites, improve search visibility, create content, manage social media and email marketing, run paid campaigns, generate B2B leads and set up marketing analytics, in English and Arabic.' },
      { q: 'Where is NAFEER DIGITAL based?', a: 'We are based in Malaysia and work with businesses worldwide. Most collaboration happens online through WhatsApp, email and video calls.' },
      { q: 'Who founded NAFEER DIGITAL?', a: 'NAFEER DIGITAL was founded by Mohamed Alhadi Ibrahim Alneel, with a background in business administration and practical experience in digital marketing, SEO, social media management, website design and development, and lead generation.' },
      { q: 'Which languages do you work in?', a: 'English and Arabic. We plan, write and build in both languages, with proper right-to-left layouts for Arabic.' }
    ],
    strip: 'NAFEER DIGITAL is a digital marketing agency based in Malaysia, serving businesses worldwide in English and Arabic.',
    stripEyebrow: 'About NAFEER DIGITAL',
    stripLink: 'More about us',
    authorBio: 'Mohamed Alhadi Ibrahim Alneel is the founder of NAFEER DIGITAL, a digital marketing agency based in Malaysia that works in English and Arabic. Articles are written and reviewed with the NAFEER DIGITAL team. We cite official documentation where we rely on it and do not publish invented statistics or client results.',
    aboutLink: 'About NAFEER DIGITAL'
  },
  ar: {
    nav: 'من نحن',
    metaTitle: 'من نحن | نفير الرقمي، وكالة تسويق رقمي في ماليزيا',
    metaDesc: 'نفير الرقمي وكالة للتسويق الرقمي والتقنية أسّسها محمد الهادي إبراهيم النيل، لمساعدة الأنشطة التجارية حول العالم على النمو والمنافسة والنجاح.',
    // Faithful Arabic translation of the owner's text.
    h1: 'عن نفير الرقمي',
    tagline: 'نموّك هو رسالتنا، ونجاحك هو شغفنا.',
    body: [
      'نفير الرقمي وكالة للتسويق الرقمي والتقنية أسّسها **محمد الهادي إبراهيم النيل**، برؤية تهدف إلى مساعدة الأنشطة التجارية حول العالم على النمو والمنافسة والنجاح في عالم يزداد اعتماداً على التقنية الرقمية.',
      'وانطلاقاً من شغفه بالتسويق الرقمي وتطوير الأعمال والتقنية وريادة الأعمال، أسّس محمد نفير الرقمي ليقدّم للأنشطة التجارية حلولاً رقمية مبتكرة وعملية تركّز على تحقيق النتائج.',
      'ومع خلفية في إدارة الأعمال وخبرة عملية في التسويق الرقمي، وتحسين محركات البحث، وإدارة وسائل التواصل الاجتماعي، وتصميم المواقع وتطويرها، وتوليد العملاء المحتملين، تركّز الوكالة على الجمع بين الإبداع والتقنية والبيانات والتفكير الاستراتيجي لمعالجة تحديات الأعمال الحقيقية.',
      'تقدّم نفير الرقمي مجموعة شاملة من الخدمات، منها [[digital-marketing-strategy|استراتيجية التسويق الرقمي]]، و[[website-design-development|تصميم المواقع وتطويرها]]، و[[seo|تحسين محركات البحث]]، و[[social-media-marketing|التسويق عبر وسائل التواصل الاجتماعي]]، و[[content-marketing|صناعة المحتوى]]، و[[b2b-lead-generation|توليد العملاء المحتملين]]، وأتمتة التسويق، وتحسين الأداء.',
      'هدفنا دعم الشركات الناشئة والأنشطة الصغيرة والمؤسسات القائمة في بناء هويات رقمية قوية، والوصول إلى الجمهور المناسب، وخلق الفرص، وتحقيق نمو مستدام.',
      'نؤمن بأن لكل نشاط تجاري القدرة على النمو متى توفرت له الاستراتيجية والتقنية والتوجيه الصحيح. وهذا الإيمان هو ما يحرّك كل ما نقوم به.'
    ],
    closing: 'في نفير الرقمي، لا نكتفي بمساعدة الأنشطة التجارية على الظهور عبر الإنترنت، بل نساعدها على التقدم، وصناعة الفرص، والنمو بثقة.',
    faqTitle: 'أسئلة شائعة عن نفير الرقمي',
    faqs: [
      { q: 'ما هي نفير الرقمي؟', a: 'نفير الرقمي وكالة للتسويق الرقمي والتقنية مقرها ماليزيا. نصمم المواقع، ونحسّن الظهور في محركات البحث، وننتج المحتوى، وندير التسويق عبر وسائل التواصل والبريد الإلكتروني، وننفذ الحملات المدفوعة، ونولّد العملاء المحتملين بين الشركات، ونعدّ تحليلات التسويق، بالعربية والإنجليزية.' },
      { q: 'أين مقر نفير الرقمي؟', a: 'مقرنا ماليزيا ونعمل مع أنشطة تجارية حول العالم. يجري معظم التعاون عبر الإنترنت من خلال واتساب والبريد الإلكتروني ومكالمات الفيديو.' },
      { q: 'من أسّس نفير الرقمي؟', a: 'أسّس نفير الرقمي محمد الهادي إبراهيم النيل، وله خلفية في إدارة الأعمال وخبرة عملية في التسويق الرقمي وتحسين محركات البحث وإدارة وسائل التواصل الاجتماعي وتصميم المواقع وتطويرها وتوليد العملاء المحتملين.' },
      { q: 'ما اللغات التي تعملون بها؟', a: 'العربية والإنجليزية. نخطط ونكتب ونبني باللغتين، مع اتجاه صحيح من اليمين إلى اليسار للصفحات العربية.' }
    ],
    strip: 'نفير الرقمي وكالة تسويق رقمي مقرها ماليزيا، تخدم الأنشطة التجارية حول العالم بالعربية والإنجليزية.',
    stripEyebrow: 'عن نفير الرقمي',
    stripLink: 'المزيد عنا',
    authorBio: 'محمد الهادي إبراهيم النيل مؤسس نفير الرقمي، وهي وكالة تسويق رقمي مقرها ماليزيا تعمل بالعربية والإنجليزية. تُكتب المقالات وتُراجع مع فريق نفير الرقمي. نستشهد بالوثائق الرسمية حيث نعتمد عليها، ولا ننشر إحصاءات أو نتائج عملاء مختلقة.',
    aboutLink: 'عن نفير الرقمي'
  }
};

module.exports = { FOUNDER, SAME_AS, INDEXNOW_KEY, ABOUT };
