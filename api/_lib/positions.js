/* The internship positions. Shared by the API (validation, admin, emails) and the
   site generator (scripts/site/careers.js), so slugs and titles never drift apart. */
const POSITIONS = [
  {
    slug: 'social-media-content-creator',
    num: '01',
    en: 'Social Media Content Creator & Manager',
    ar: 'صانع ومدير محتوى وسائل التواصل الاجتماعي',
    defaultSeats: 5
  },
  {
    slug: 'business-development-executive',
    num: '02',
    en: 'Business Development & Client Outreach Executive',
    ar: 'مسؤول تطوير الأعمال والتواصل مع العملاء',
    defaultSeats: 5
  }
];

const bySlug = slug => POSITIONS.find(p => p.slug === slug) || null;

module.exports = { POSITIONS, bySlug };
