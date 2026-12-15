/**
 * Shared article metadata. Order = display order on the blog home.
 * datePublished comes from the original publication; dateModified is the
 * date of this editorial revision.
 */
const published = '2026-11-01';
const modified = '2026-12-15';
module.exports = [
  { slug: 'how-seo-helps-small-businesses', cat: 'seo', services: ['seo', 'local-seo', 'content-marketing'],
    alt: { en: 'Paper-craft shopfront beside a large brass magnifying glass', ar: 'واجهة متجر ورقية بجانب عدسة مكبرة نحاسية كبيرة' } },
  { slug: 'seo-vs-paid-advertising', cat: 'seo', services: ['seo', 'google-ads', 'ppc-advertising'],
    alt: { en: 'Brass balance scale holding a young plant on one side and coins on the other', ar: 'ميزان نحاسي يحمل نبتة صغيرة في كفة وعملات معدنية في الكفة الأخرى' } },
  { slug: 'generate-high-quality-b2b-leads', cat: 'growth', services: ['b2b-lead-generation', 'content-marketing', 'email-marketing'],
    alt: { en: 'Brass funnel filtering many blank cards into a few neat burgundy cards', ar: 'قمع نحاسي يصفّي بطاقات كثيرة إلى بطاقات قليلة مرتبة' } },
  { slug: 'how-to-build-digital-marketing-strategy', cat: 'strategy', services: ['digital-marketing-strategy', 'marketing-analytics'],
    alt: { en: 'Drafting compass, ruler and pencil on a burgundy blueprint sheet', ar: 'فرجار ومسطرة وقلم على ورقة مخطط بلون عنابي' } },
  { slug: 'common-seo-mistakes', cat: 'seo', services: ['technical-seo', 'seo'],
    alt: { en: 'Tangled burgundy thread turning into one straight brass line', ar: 'خيط عنابي متشابك يتحول إلى خط نحاسي مستقيم' } },
  { slug: 'data-analytics-marketing-performance', cat: 'analytics', services: ['marketing-analytics', 'google-ads'],
    alt: { en: 'Brass and burgundy cylinders arranged like a bar chart with a magnifier', ar: 'أسطوانات نحاسية وعنابية مرتبة كرسم بياني بجانب عدسة مكبرة' } },
  { slug: 'attract-international-customers', cat: 'markets', services: ['technical-seo', 'b2b-lead-generation'],
    alt: { en: 'Brass desk globe with paper airplanes circling it on thin wires', ar: 'كرة أرضية نحاسية تحيط بها طائرات ورقية على أسلاك رفيعة' } },
  { slug: 'marketing-strategies-malaysian-businesses', cat: 'markets', services: ['local-seo', 'b2b-lead-generation', 'social-media-marketing'],
    alt: { en: 'Layered paper-cut city skyline with twin towers and palm leaves', ar: 'أفق مدينة من الورق المقصوص مع برجين توأمين وأوراق نخيل' } },
  { slug: 'build-strong-online-presence', cat: 'web', services: ['website-design-development', 'branding-and-brand-strategy', 'social-media-marketing'],
    alt: { en: 'Paper building facade with one warmly lit window', ar: 'واجهة مبنى ورقية بنافذة واحدة مضاءة بدفء' } },
  { slug: 'seo-fundamentals-growing-brands', cat: 'seo', services: ['seo', 'technical-seo', 'content-marketing'],
    alt: { en: 'Young plant with paper leaves growing from a stack of books', ar: 'نبتة صغيرة بأوراق ورقية تنمو من كومة كتب' } },
  { slug: 'why-every-business-needs-marketing-strategy', cat: 'strategy', services: ['digital-marketing-strategy', 'branding-and-brand-strategy'],
    alt: { en: 'Burgundy and brass chess pieces placed deliberately on a board', ar: 'قطع شطرنج عنابية ونحاسية موضوعة بعناية على الرقعة' } },
  { slug: 'digital-marketing-strategies-2027', cat: 'strategy', services: ['digital-marketing-strategy', 'email-marketing', 'marketing-analytics'],
    alt: { en: 'Antique brass compass resting on stepped layers of paper', ar: 'بوصلة نحاسية قديمة على طبقات ورقية متدرجة' } },
  { slug: 'marketing-businesses-vs-consumers', cat: 'growth', services: ['b2b-lead-generation', 'social-media-marketing'],
    alt: { en: 'Burgundy leather briefcase beside an ivory shopping bag', ar: 'حقيبة أعمال جلدية عنابية بجانب كيس تسوق عاجي' } }
].map(a => ({ ...a, published, modified }));
