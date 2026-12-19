/* The two internship positions. Each slug is also the vacancy slug in the admin (Supabase
   table vacancies), which holds the live seats text and open/closed status. */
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
