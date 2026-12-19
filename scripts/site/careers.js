/* Careers / internship content (EN + AR).
   Position slugs and titles come from scripts/site/positions.js (each slug is also the vacancy slug in the admin). */
const { POSITIONS } = require('./positions');
const title = (slug, l) => POSITIONS.find(p => p.slug === slug)[l];

const SOCIAL = 'social-media-content-creator';
const BIZ = 'business-development-executive';

module.exports = {
  en: {
    nav: 'Careers',
    metaTitle: 'Careers & Internships | NAFEER DIGITAL',
    metaDesc: 'Grow with NAFEER DIGITAL: two 3-month internship tracks in social media content and business development, with real projects, a certificate and a recommendation letter.',
    eyebrow: 'Careers · Internship programme',
    h1: ['Build Your Future.', 'Create Impact.', 'Grow With NAFEER DIGITAL.'],
    lead: 'Discover opportunities to develop your skills, gain practical experience, work on real projects, and build your professional future.',
    lead2: 'Join NAFEER DIGITAL and become part of a growing digital agency focused on creativity, marketing, technology, and business development.',
    ctaExplore: 'Explore Opportunities', ctaWhy: 'Why Join Us?',
    heroAlt: 'A paper tree growing from a stack of books, a symbol of learning and growth',
    heroFacts: [
      { i: 'briefcase', t: '2 internship tracks' },
      { i: 'calendar', t: '3-month programme' },
      { i: 'laptop', t: '100% remote' },
      { i: 'award', t: 'Certificate + recommendation letter' }
    ],
    heroCard: { k: 'Now accepting applications', v: 'Two open positions' },
    askWa: 'Ask on WhatsApp',
    waText: 'Hello NAFEER DIGITAL, I have a question about the internship.',

    whyEyebrow: 'Why join NAFEER DIGITAL?',
    whyTitle: 'More Than an Internship. An Opportunity to Grow.',
    whyLead: 'At NAFEER DIGITAL, we believe in practical learning, creativity, teamwork, and professional development. Our internship opportunities are designed to help individuals gain valuable experience while contributing to real business activities.',
    benefits: [
      { i: 'briefcase', t: 'Practical Experience', d: 'Participate in real projects and business activities.' },
      { i: 'chart', t: 'Professional Development', d: 'Develop valuable skills for your future career.' },
      { i: 'layers', t: 'Portfolio Building', d: 'Create work samples that demonstrate your abilities.' },
      { i: 'compass', t: 'Industry Exposure', d: 'Experience digital marketing and business development.' },
      { i: 'spark', t: 'Creative Environment', d: 'Share ideas and contribute to projects.' },
      { i: 'users', t: 'Team Collaboration', d: 'Develop communication and teamwork skills.' },
      { i: 'award', t: 'Career Development', d: 'Build confidence and professional experience.' },
      { i: 'globe', t: 'International Exposure', d: 'Gain exposure to digital services and different business markets.' }
    ],

    posEyebrow: 'Open positions',
    posTitle: 'Available Internship Opportunities',
    posLead: 'Two focused tracks, each with a small number of seats so every intern gets real responsibility and regular feedback.',
    seatsFallback: '4–5 Available Seats',
    seatsOne: '1 Available Seat', seatsMany: '{n} Available Seats', seatsClosed: 'Applications Closed',
    focusLabel: 'Focus', viewDetails: 'View Details', applyNow: 'Apply Now', positionLabel: 'Position',
    durationLabel: 'Duration', duration: '3 months', locationLabel: 'Location', remote: 'Remote', remoteLong: 'Remote · work from anywhere', typeLabel: 'Type', type: 'Unpaid internship',
    recognitionLabel: 'On completion', recognition: 'Certificate + recommendation letter',
    seatsLabel: 'Available seats',

    getEyebrow: 'Internship benefits',
    getTitle: 'What every intern receives',
    getLead: 'The same honest package for both positions, for every intern who completes the 3 months.',
    get: [
      { i: 'award', t: 'Certificate of completion', d: 'Issued to every intern who completes the 3-month programme.' },
      { i: 'pen', t: 'Recommendation letter', d: 'A personal letter signed by our co-founders.' },
      { i: 'layers', t: 'A real portfolio', d: 'Real posts, emails and results to show future employers.' },
      { i: 'users', t: 'Mentorship', d: 'Regular feedback and guidance from our team.' }
    ],
    samplesTitle: 'Sample documents',
    samplesLead: 'Samples of the documents we issue. Each one is personalised with your name, role and dates.',
    sampleCert: 'Sample certificate of completion', sampleLetter: 'Sample letter of recommendation', viewFull: 'View full size',
    sampleCertAlt: 'Sample NAFEER DIGITAL internship certificate of completion, marked SAMPLE',
    sampleLetterAlt: 'Sample NAFEER DIGITAL letter of recommendation, marked SAMPLE',

    processEyebrow: 'Recruitment process',
    processTitle: 'Your path from first click to first day',
    process: [
      { t: 'Explore Opportunities', d: 'Read about our two internship tracks and what each one involves.' },
      { t: 'Choose Your Position', d: 'Pick the role that best matches your skills and interests.' },
      { t: 'Submit Your Application', d: 'Complete one short form. It takes about 2–3 minutes.' },
      { t: 'Application Review', d: 'Our recruitment team reviews every application carefully.' },
      { t: 'Interview or Further Assessment', d: 'Shortlisted candidates are invited to a short interview or a small task.' }
    ],

    noteTitle: 'To be clear: this internship is unpaid',
    note: 'We are honest about this. In return, we offer real learning, real experience, a certificate, a recommendation letter and support from our team. We do not promise employment after the internship.',
    faqs: [
      { q: 'Is the internship paid?', a: 'No. It is unpaid. You get real experience, mentorship, a certificate and a recommendation letter when you complete the 3 months.' },
      { q: 'How long is the internship?', a: 'Three months. Please apply only if you can commit to the full programme.' },
      { q: 'Is the internship remote?', a: 'Yes. Both positions are fully remote, so you can join from anywhere with a laptop and a stable internet connection. We work together online through scheduled check-ins and shared tools.' },
      { q: 'Do I need experience or a degree?', a: 'No. Students and fresh graduates are welcome. Each position lists its requirements, and the additional advantages are a plus, not a must.' },
      { q: 'Can I apply for both positions?', a: 'Yes. Submit a separate application for each position you are interested in.' },
      { q: 'Will I get a job after the internship?', a: 'Interns who show dedication, curiosity and commitment may be offered a role, but we cannot promise a job to everyone.' },
      { q: 'What happens after I apply?', a: 'Our recruitment team reviews every application. We contact shortlisted candidates for a short interview or a small assessment.' }
    ],
    finalTitle: 'Ready to grow with us?',
    finalText: 'Choose your position and apply in about 2–3 minutes.',

    /* ---------- position detail pages ---------- */
    detailMetaTitle: t => `${t} Internship | NAFEER DIGITAL`,
    overviewTitle: 'Position overview', respTitle: 'Responsibilities', reqTitle: 'Requirements', advTitle: 'Additional advantages', gainTitle: 'What you will gain',
    benefitsTitle: 'Internship benefits',
    allPositions: 'All positions', otherPosition: 'Also open',
    positions: {
      [SOCIAL]: {
        title: title(SOCIAL, 'en'),
        metaTitle: 'Social Media Content Creator Internship | NAFEER DIGITAL',
        metaDesc: 'Social media internship at NAFEER DIGITAL: create Reels, TikToks and Shorts, plan content calendars and grow brands online. Remote, 3 months, certificate and letter.',
        img: 'build-strong-online-presence',
        imgAlt: 'A modern paper building model on an ivory backdrop, a symbol of building an online brand',
        focus: ['Social media management', 'Content creation', 'Short-form video production', 'Creative campaigns', 'Online brand development'],
        overview: 'We are looking for creative and motivated individuals who are passionate about social media, digital content, and online brand development.',
        responsibilities: [
          'Manage TikTok, Instagram, Facebook, LinkedIn, and YouTube content.',
          'Create engaging videos, Reels, Stories, and YouTube Shorts.',
          'Develop captions, scripts, headlines, and content ideas.',
          'Research trends, hashtags, and audience interests.',
          'Prepare weekly and monthly content calendars.',
          'Design and publish professional social media posts.',
          'Maintain consistent brand communication.',
          'Monitor engagement and content performance.',
          'Suggest creative strategies to increase reach and visibility.'
        ],
        requirements: [
          'Understanding of major social media platforms.',
          'Creativity and content development skills.',
          'Good writing and communication skills.',
          'Basic video editing using CapCut or similar tools.',
          'Basic graphic design using Canva or similar tools.',
          'Understanding of social media trends.',
          'Good organizational skills.',
          'Ability to meet deadlines.',
          'Arabic and English are desirable.'
        ],
        advantages: [
          'Previous social media experience.',
          'Experience creating business content.',
          'A portfolio of videos, graphics, or social media work.',
          'Familiarity with Meta Business Suite and analytics.'
        ],
        gain: [
          'Practical social media management experience.',
          'Content creation and video production skills.',
          'Experience working with business brands.',
          'Professional portfolio development.',
          'Exposure to digital marketing strategies.'
        ]
      },
      [BIZ]: {
        title: title(BIZ, 'en'),
        metaTitle: 'Business Development Internship | NAFEER DIGITAL',
        metaDesc: 'Business development internship at NAFEER DIGITAL: research prospects, write outreach emails and generate B2B leads. Remote, 3 months, certificate and letter.',
        img: 'generate-high-quality-b2b-leads',
        imgAlt: 'A brass funnel turning loose paper into a neat stack, a symbol of lead generation',
        focus: ['Email marketing', 'Business research', 'Lead generation', 'Client outreach', 'Business development'],
        overview: 'We are looking for motivated individuals interested in business development, marketing, and professional communication.',
        responsibilities: [
          'Research and identify potential customers and businesses.',
          'Find companies that may need our digital services.',
          'Write and send professional business emails.',
          'Conduct personalized email outreach.',
          'Support email marketing campaigns.',
          'Identify prospects through LinkedIn and other business platforms.',
          'Generate and organize business leads.',
          'Follow up with potential clients.',
          'Maintain professional communication.',
          'Track outreach activities and responses.',
          'Support client acquisition and business development.'
        ],
        requirements: [
          'Good written and spoken English.',
          'Strong communication skills.',
          'Ability to write professional emails.',
          'Basic understanding of email marketing.',
          'Interest in sales, marketing, or business development.',
          'Familiarity with LinkedIn and online research.',
          'Good organizational and research skills.',
          'Confidence in communicating with potential clients.',
          'Professional attitude and persistence.',
          'Arabic is an advantage.'
        ],
        advantages: [
          'Previous experience in sales or business development.',
          'Experience with email marketing platforms.',
          'Familiarity with CRM systems.',
          'Experience with LinkedIn outreach.',
          'Understanding of digital marketing services.'
        ],
        gain: [
          'Practical business development experience.',
          'Professional communication skills.',
          'Lead generation experience.',
          'Exposure to B2B marketing.',
          'Experience with real business outreach.'
        ]
      }
    },

    /* ---------- application form ---------- */
    form: {
      title: 'Apply for this position', applyingFor: 'You are applying for', intro: 'One short page. It takes about 2–3 minutes. Fields marked * are required.',
      name: 'Full Name', email: 'Email Address', phone: 'WhatsApp / Phone Number', phoneHint: 'Include your country code, for example +60 11 7006 6150.',
      cv: 'Upload CV / Resume', cvHint: 'PDF preferred. DOC or DOCX also accepted. Max 3 MB.',
      photo: 'Upload Professional Photograph', photoHint: 'JPG, JPEG or PNG. Max 2 MB.',
      chooseFile: 'Choose file', noFile: 'No file chosen',
      motivation: 'Why would you like to join NAFEER DIGITAL?', motivationHint: 'A short statement, maximum 500 characters.', counter: '{n} / 500',
      optional: 'Optional details', optionalTag: 'optional',
      country: 'Country of Residence', linkedin: 'LinkedIn Profile', portfolio: 'Portfolio or Previous Work Link', comments: 'Additional Comments',
      consent: 'I agree that NAFEER DIGITAL may store and review my application and documents for recruitment purposes only.',
      honeypot: 'Leave this field empty',
      submit: 'Submit Application', required: 'required',
      uploadingCv: 'Uploading your CV…', uploadingPhoto: 'Uploading your photo…', sending: 'Sending your application…',
      success: 'Thank you for your interest in NAFEER DIGITAL! Your application has been successfully received. Our recruitment team will review your application and contact you if you are shortlisted.',
      successTitle: 'Application received',
      errName: 'Please enter your full name.', errEmail: 'Please enter a valid email address.', errPhone: 'Please enter a valid WhatsApp or phone number.',
      errCv: 'Please upload your CV (PDF, DOC or DOCX, max 3 MB).', errCvType: 'Your CV must be a PDF, DOC or DOCX file.', errCvSize: 'Your CV is larger than 3 MB.',
      errPhoto: 'Please upload a photograph (JPG, JPEG or PNG, max 2 MB).', errPhotoType: 'Your photograph must be a JPG, JPEG or PNG file.', errPhotoSize: 'Your photograph is larger than 2 MB.',
      errMotivation: 'Please tell us briefly why you would like to join (at least 20 characters).', errMotivationLong: 'Please keep your statement to 500 characters or fewer.',
      errUrl: 'Please enter a valid link, or leave this field empty.', errComments: 'Please keep your comments to 1,000 characters or fewer.',
      errConsent: 'Please agree to the privacy statement to continue.',
      errSummary: 'Please check the fields marked in red.',
      errClosed: 'Applications for this position are currently closed. Thank you for your interest.',
      errRate: 'Too many attempts. Please wait a while and try again.',
      errExpired: 'Your upload expired. Please choose your files again and resubmit.', errTotal: 'Your CV and photo together must be under 4 MB. Please choose smaller files.',
      errSend: 'Sorry, your application could not be sent right now. Please try again in a few minutes, or contact us on WhatsApp or by email:',
      noscript: 'Please enable JavaScript to apply online, or contact us on WhatsApp: +60 11-7006 6150.',
      closedNote: 'Applications for this position are currently closed.'
    }
  },

  ar: {
    nav: 'الوظائف',
    metaTitle: 'الوظائف وفرص التدريب | نفير الرقمي',
    metaDesc: 'انمُ مع نفير الرقمي: مساران للتدريب لمدة 3 أشهر في صناعة محتوى التواصل الاجتماعي وتطوير الأعمال، مع مشاريع حقيقية وشهادة وخطاب توصية.',
    eyebrow: 'الوظائف · برنامج التدريب',
    h1: ['ابنِ مستقبلك.', 'اصنع أثراً.', 'وانمُ مع نفير الرقمي.'],
    lead: 'اكتشف فرصاً لتطوير مهاراتك، واكتساب خبرة عملية، والعمل على مشاريع حقيقية، وبناء مستقبلك المهني.',
    lead2: 'انضم إلى نفير الرقمي وكن جزءاً من وكالة رقمية نامية تركّز على الإبداع والتسويق والتقنية وتطوير الأعمال.',
    ctaExplore: 'استكشف الفرص', ctaWhy: 'لماذا تنضم إلينا؟',
    heroAlt: 'شجرة ورقية تنمو من كومة كتب، رمزاً للتعلّم والنمو',
    heroFacts: [
      { i: 'briefcase', t: 'مساران للتدريب' },
      { i: 'calendar', t: 'برنامج لمدة 3 أشهر' },
      { i: 'laptop', t: 'عن بُعد بالكامل' },
      { i: 'award', t: 'شهادة وخطاب توصية' }
    ],
    heroCard: { k: 'نستقبل الطلبات الآن', v: 'وظيفتان متاحتان' },
    askWa: 'اسألنا عبر واتساب',
    waText: 'مرحباً نفير الرقمي، لدي سؤال عن التدريب.',

    whyEyebrow: 'لماذا تنضم إلى نفير الرقمي؟',
    whyTitle: 'أكثر من مجرد تدريب. فرصة حقيقية للنمو.',
    whyLead: 'في نفير الرقمي نؤمن بالتعلّم العملي والإبداع والعمل الجماعي والتطوير المهني. صُممت فرص التدريب لدينا لتساعدك على اكتساب خبرة قيّمة وأنت تساهم في أنشطة عمل حقيقية.',
    benefits: [
      { i: 'briefcase', t: 'خبرة عملية', d: 'شارك في مشاريع وأنشطة عمل حقيقية.' },
      { i: 'chart', t: 'تطوير مهني', d: 'طوّر مهارات قيّمة لمستقبلك المهني.' },
      { i: 'layers', t: 'بناء ملف أعمال', d: 'أنشئ نماذج من أعمالك تُبرز قدراتك.' },
      { i: 'compass', t: 'معرفة المجال عن قرب', d: 'عِش تجربة التسويق الرقمي وتطوير الأعمال من الداخل.' },
      { i: 'spark', t: 'بيئة إبداعية', d: 'شارك أفكارك وساهم في المشاريع.' },
      { i: 'users', t: 'العمل ضمن فريق', d: 'طوّر مهارات التواصل والعمل الجماعي.' },
      { i: 'award', t: 'تطوير المسار المهني', d: 'اكتسب الثقة والخبرة المهنية.' },
      { i: 'globe', t: 'انفتاح دولي', d: 'تعرّف على الخدمات الرقمية وأسواق أعمال مختلفة.' }
    ],

    posEyebrow: 'الوظائف المتاحة',
    posTitle: 'فرص التدريب المتاحة',
    posLead: 'مساران مركّزان، لكل منهما عدد محدود من المقاعد، ليحصل كل متدرب على مسؤولية حقيقية وملاحظات منتظمة.',
    seatsFallback: '4–5 مقاعد متاحة',
    seatsOne: 'مقعد واحد متاح', seatsTwo: 'مقعدان متاحان', seatsFew: '{n} مقاعد متاحة', seatsMany: '{n} مقعداً متاحاً', seatsClosed: 'التقديم مغلق حالياً',
    focusLabel: 'مجالات التركيز', viewDetails: 'عرض التفاصيل', applyNow: 'قدّم الآن', positionLabel: 'الوظيفة',
    durationLabel: 'المدة', duration: '3 أشهر', locationLabel: 'مكان العمل', remote: 'عن بُعد', remoteLong: 'عن بُعد · من أي مكان', typeLabel: 'النوع', type: 'تدريب غير مدفوع',
    recognitionLabel: 'عند الإتمام', recognition: 'شهادة وخطاب توصية',
    seatsLabel: 'المقاعد المتاحة',

    getEyebrow: 'مزايا التدريب',
    getTitle: 'ما يحصل عليه كل متدرب',
    getLead: 'المزايا نفسها وبكل وضوح في الوظيفتين، لكل متدرب يُكمل الأشهر الثلاثة.',
    get: [
      { i: 'award', t: 'شهادة إتمام', d: 'تُمنح لكل متدرب يُكمل برنامج الأشهر الثلاثة.' },
      { i: 'pen', t: 'خطاب توصية', d: 'خطاب شخصي موقّع من مؤسسي الشركة.' },
      { i: 'layers', t: 'ملف أعمال حقيقي', d: 'منشورات ورسائل ونتائج حقيقية تعرضها على أصحاب العمل.' },
      { i: 'users', t: 'إرشاد', d: 'ملاحظات وتوجيه منتظم من فريقنا.' }
    ],
    samplesTitle: 'نماذج الوثائق',
    samplesLead: 'نماذج من الوثائق التي نصدرها باللغة الإنجليزية. تُكتب كل وثيقة باسمك ووظيفتك وتواريخ تدريبك.',
    sampleCert: 'نموذج شهادة الإتمام', sampleLetter: 'نموذج خطاب التوصية', viewFull: 'عرض بالحجم الكامل',
    sampleCertAlt: 'نموذج شهادة إتمام التدريب من نفير الرقمي، عليه علامة «نموذج»',
    sampleLetterAlt: 'نموذج خطاب توصية من نفير الرقمي، عليه علامة «نموذج»',

    processEyebrow: 'مراحل التوظيف',
    processTitle: 'طريقك من أول نقرة إلى أول يوم',
    process: [
      { t: 'استكشف الفرص', d: 'تعرّف على مساري التدريب لدينا وما يتضمنه كل منهما.' },
      { t: 'اختر وظيفتك', d: 'اختر الدور الأنسب لمهاراتك واهتماماتك.' },
      { t: 'أرسل طلبك', d: 'املأ نموذجاً قصيراً واحداً في دقيقتين إلى ثلاث دقائق تقريباً.' },
      { t: 'مراجعة الطلب', d: 'يراجع فريق التوظيف كل طلب بعناية.' },
      { t: 'مقابلة أو تقييم إضافي', d: 'ندعو المرشحين المختارين إلى مقابلة قصيرة أو مهمة بسيطة.' }
    ],

    noteTitle: 'للتوضيح: هذا التدريب غير مدفوع',
    note: 'نحن صادقون في ذلك. وفي المقابل نقدّم تعلّماً حقيقياً، وخبرة حقيقية، وشهادة، وخطاب توصية، ودعماً من فريقنا. ولا نعد بوظيفة بعد انتهاء التدريب.',
    faqs: [
      { q: 'هل التدريب مدفوع؟', a: 'لا، التدريب غير مدفوع. تحصل على خبرة حقيقية وإرشاد وشهادة وخطاب توصية عند إكمال 3 أشهر.' },
      { q: 'كم مدة التدريب؟', a: 'ثلاثة أشهر. نرجو أن تتقدّم فقط إن كنت قادراً على الالتزام بالبرنامج كاملاً.' },
      { q: 'هل التدريب عن بُعد؟', a: 'نعم. كلا المسارين عن بُعد بالكامل، فيمكنك الانضمام من أي مكان بجهاز حاسوب واتصال إنترنت مستقر. نعمل معاً عبر الإنترنت من خلال اجتماعات متابعة منتظمة وأدوات مشتركة.' },
      { q: 'هل أحتاج إلى خبرة أو شهادة جامعية؟', a: 'لا. الطلاب والخريجون الجدد مرحّب بهم. لكل وظيفة متطلباتها، أما المزايا الإضافية فهي نقطة لصالحك وليست شرطاً.' },
      { q: 'هل يمكنني التقديم على الوظيفتين؟', a: 'نعم. أرسل طلباً منفصلاً لكل وظيفة تهتم بها.' },
      { q: 'هل سأحصل على وظيفة بعد التدريب؟', a: 'قد نعرض وظيفة على المتدربين الذين يُظهرون الالتزام والفضول والجدية، لكن لا نستطيع أن نعد الجميع بوظيفة.' },
      { q: 'ماذا يحدث بعد التقديم؟', a: 'يراجع فريق التوظيف كل الطلبات، ونتواصل مع المرشحين المختارين لإجراء مقابلة قصيرة أو تقييم بسيط.' }
    ],
    finalTitle: 'هل أنت مستعد للنمو معنا؟',
    finalText: 'اختر وظيفتك وقدّم طلبك في دقيقتين إلى ثلاث دقائق تقريباً.',

    detailMetaTitle: t => `تدريب: ${t} | نفير الرقمي`,
    overviewTitle: 'نظرة عامة على الوظيفة', respTitle: 'المسؤوليات', reqTitle: 'المتطلبات', advTitle: 'مزايا إضافية', gainTitle: 'ماذا ستكسب',
    benefitsTitle: 'مزايا التدريب',
    allPositions: 'كل الوظائف', otherPosition: 'متاح أيضاً',
    positions: {
      [SOCIAL]: {
        title: title(SOCIAL, 'ar'),
        metaTitle: 'تدريب صناعة محتوى وسائل التواصل الاجتماعي | نفير الرقمي',
        metaDesc: 'تدريب في وسائل التواصل الاجتماعي لدى نفير الرقمي: اصنع الريلز والفيديوهات القصيرة، وخطّط تقويمات المحتوى، وابنِ حضور العلامات التجارية. 3 أشهر مع شهادة وخطاب توصية.',
        img: 'build-strong-online-presence',
        imgAlt: 'مجسّم ورقي لمبنى عصري على خلفية عاجية، رمزاً لبناء علامة تجارية على الإنترنت',
        focus: ['إدارة وسائل التواصل الاجتماعي', 'صناعة المحتوى', 'إنتاج الفيديوهات القصيرة', 'الحملات الإبداعية', 'بناء العلامة التجارية على الإنترنت'],
        overview: 'نبحث عن أشخاص مبدعين ومتحمسين، شغوفين بوسائل التواصل الاجتماعي والمحتوى الرقمي وبناء العلامات التجارية على الإنترنت.',
        responsibilities: [
          'إدارة المحتوى على تيك توك وإنستغرام وفيسبوك ولينكدإن ويوتيوب.',
          'إنتاج فيديوهات جذابة وريلز وقصص وفيديوهات يوتيوب القصيرة.',
          'كتابة التعليقات والنصوص والعناوين وأفكار المحتوى.',
          'البحث في الترندات والوسوم واهتمامات الجمهور.',
          'إعداد تقويمات محتوى أسبوعية وشهرية.',
          'تصميم منشورات احترافية ونشرها على وسائل التواصل.',
          'الحفاظ على تواصل متّسق مع هوية العلامة التجارية.',
          'متابعة التفاعل وأداء المحتوى.',
          'اقتراح استراتيجيات إبداعية لزيادة الوصول والظهور.'
        ],
        requirements: [
          'فهم لمنصات التواصل الاجتماعي الرئيسية.',
          'الإبداع ومهارات تطوير المحتوى.',
          'مهارات جيدة في الكتابة والتواصل.',
          'مهارات أساسية في مونتاج الفيديو باستخدام كاب كات أو أدوات مشابهة.',
          'مهارات أساسية في التصميم باستخدام كانفا أو أدوات مشابهة.',
          'فهم لترندات وسائل التواصل الاجتماعي.',
          'مهارات تنظيمية جيدة.',
          'القدرة على الالتزام بالمواعيد النهائية.',
          'يُفضَّل إتقان العربية والإنجليزية.'
        ],
        advantages: [
          'خبرة سابقة في إدارة وسائل التواصل الاجتماعي.',
          'خبرة في صناعة محتوى للأعمال التجارية.',
          'ملف أعمال يضم فيديوهات أو تصاميم أو أعمالاً على وسائل التواصل.',
          'الإلمام بمنصة ميتا للأعمال وأدوات التحليلات.'
        ],
        gain: [
          'خبرة عملية في إدارة وسائل التواصل الاجتماعي.',
          'مهارات في صناعة المحتوى وإنتاج الفيديو.',
          'خبرة في العمل مع علامات تجارية لأعمال حقيقية.',
          'بناء ملف أعمال احترافي.',
          'الاطلاع على استراتيجيات التسويق الرقمي.'
        ]
      },
      [BIZ]: {
        title: title(BIZ, 'ar'),
        metaTitle: 'تدريب تطوير الأعمال والتواصل مع العملاء | نفير الرقمي',
        metaDesc: 'تدريب في تطوير الأعمال لدى نفير الرقمي: ابحث عن العملاء المحتملين، واكتب رسائل تواصل مهنية، وولّد فرصاً بين الشركات. 3 أشهر مع شهادة وخطاب توصية.',
        img: 'generate-high-quality-b2b-leads',
        imgAlt: 'قمع نحاسي يحوّل أوراقاً متناثرة إلى كومة مرتبة، رمزاً لتوليد العملاء المحتملين',
        focus: ['التسويق عبر البريد الإلكتروني', 'البحث في الأعمال', 'توليد العملاء المحتملين', 'التواصل مع العملاء', 'تطوير الأعمال'],
        overview: 'نبحث عن أشخاص متحمسين ومهتمين بتطوير الأعمال والتسويق والتواصل المهني.',
        responsibilities: [
          'البحث عن العملاء والشركات المحتملة وتحديدها.',
          'إيجاد الشركات التي قد تحتاج إلى خدماتنا الرقمية.',
          'كتابة رسائل بريد إلكتروني مهنية وإرسالها.',
          'التواصل المخصّص مع كل جهة عبر البريد الإلكتروني.',
          'دعم حملات التسويق عبر البريد الإلكتروني.',
          'تحديد العملاء المحتملين عبر لينكدإن ومنصات الأعمال الأخرى.',
          'توليد قوائم العملاء المحتملين وتنظيمها.',
          'متابعة العملاء المحتملين.',
          'الحفاظ على تواصل مهني.',
          'تتبّع أنشطة التواصل والردود.',
          'دعم استقطاب العملاء وتطوير الأعمال.'
        ],
        requirements: [
          'لغة إنجليزية جيدة كتابةً ومحادثةً.',
          'مهارات تواصل قوية.',
          'القدرة على كتابة رسائل بريد إلكتروني مهنية.',
          'فهم أساسي للتسويق عبر البريد الإلكتروني.',
          'اهتمام بالمبيعات أو التسويق أو تطوير الأعمال.',
          'الإلمام بلينكدإن والبحث عبر الإنترنت.',
          'مهارات جيدة في التنظيم والبحث.',
          'الثقة في التواصل مع العملاء المحتملين.',
          'سلوك مهني ومثابرة.',
          'إتقان العربية ميزة إضافية.'
        ],
        advantages: [
          'خبرة سابقة في المبيعات أو تطوير الأعمال.',
          'خبرة في استخدام منصات التسويق عبر البريد الإلكتروني.',
          'الإلمام بأنظمة إدارة علاقات العملاء.',
          'خبرة في التواصل عبر لينكدإن.',
          'فهم لخدمات التسويق الرقمي.'
        ],
        gain: [
          'خبرة عملية في تطوير الأعمال.',
          'مهارات في التواصل المهني.',
          'خبرة في توليد العملاء المحتملين.',
          'الاطلاع على التسويق بين الشركات.',
          'خبرة في تواصل حقيقي مع الأعمال.'
        ]
      }
    },

    form: {
      title: 'قدّم على هذه الوظيفة', applyingFor: 'أنت تتقدّم لوظيفة', intro: 'صفحة واحدة قصيرة تستغرق دقيقتين إلى ثلاث دقائق تقريباً. الحقول المعلّمة بـ * مطلوبة.',
      name: 'الاسم الكامل', email: 'البريد الإلكتروني', phone: 'رقم واتساب أو الهاتف', phoneHint: 'اكتب الرقم مع رمز الدولة، مثل ‎+60 11 7006 6150.',
      cv: 'ارفع سيرتك الذاتية', cvHint: 'يُفضَّل ملف PDF، ونقبل أيضاً DOC أو DOCX. الحد الأقصى 3 ميغابايت.',
      photo: 'ارفع صورة شخصية احترافية', photoHint: 'بصيغة JPG أو JPEG أو PNG. الحد الأقصى 2 ميغابايت.',
      chooseFile: 'اختر ملفاً', noFile: 'لم يتم اختيار ملف',
      motivation: 'لماذا تودّ الانضمام إلى نفير الرقمي؟', motivationHint: 'نبذة قصيرة لا تتجاوز 500 حرف.', counter: '{n} / 500',
      optional: 'تفاصيل اختيارية', optionalTag: 'اختياري',
      country: 'بلد الإقامة', linkedin: 'حسابك على لينكدإن', portfolio: 'رابط ملف أعمالك أو أعمال سابقة', comments: 'ملاحظات إضافية',
      consent: 'أوافق على أن تحفظ نفير الرقمي طلبي ووثائقي وتراجعها لأغراض التوظيف فقط.',
      honeypot: 'اترك هذا الحقل فارغاً',
      submit: 'أرسل الطلب', required: 'مطلوب',
      uploadingCv: 'جارٍ رفع سيرتك الذاتية…', uploadingPhoto: 'جارٍ رفع صورتك…', sending: 'جارٍ إرسال طلبك…',
      success: 'شكراً لاهتمامك بنفير الرقمي! تم استلام طلبك بنجاح. سيراجع فريق التوظيف طلبك، وسنتواصل معك إذا تم اختيارك ضمن القائمة المختصرة.',
      successTitle: 'تم استلام طلبك',
      errName: 'يرجى كتابة اسمك الكامل.', errEmail: 'يرجى كتابة بريد إلكتروني صحيح.', errPhone: 'يرجى كتابة رقم واتساب أو هاتف صحيح.',
      errCv: 'يرجى رفع سيرتك الذاتية (بصيغة PDF أو DOC أو DOCX، بحد أقصى 3 ميغابايت).', errCvType: 'يجب أن تكون السيرة الذاتية بصيغة PDF أو DOC أو DOCX.', errCvSize: 'حجم السيرة الذاتية أكبر من 3 ميغابايت.',
      errPhoto: 'يرجى رفع صورة شخصية (بصيغة JPG أو JPEG أو PNG، بحد أقصى 2 ميغابايت).', errPhotoType: 'يجب أن تكون الصورة بصيغة JPG أو JPEG أو PNG.', errPhotoSize: 'حجم الصورة أكبر من 2 ميغابايت.',
      errMotivation: 'يرجى أن تخبرنا باختصار لماذا تودّ الانضمام (20 حرفاً على الأقل).', errMotivationLong: 'يرجى ألا تتجاوز النبذة 500 حرف.',
      errUrl: 'يرجى كتابة رابط صحيح أو ترك الحقل فارغاً.', errComments: 'يرجى ألا تتجاوز الملاحظات 1000 حرف.',
      errConsent: 'يرجى الموافقة على بيان الخصوصية للمتابعة.',
      errSummary: 'يرجى مراجعة الحقول المعلّمة باللون الأحمر.',
      errClosed: 'التقديم على هذه الوظيفة مغلق حالياً. شكراً لاهتمامك.',
      errRate: 'محاولات كثيرة. يرجى الانتظار قليلاً ثم المحاولة مجدداً.',
      errExpired: 'انتهت صلاحية الملفات المرفوعة. يرجى اختيار ملفاتك مجدداً وإعادة الإرسال.', errTotal: 'يجب أن يكون مجموع حجم السيرة الذاتية والصورة أقل من 4 ميغابايت. يرجى اختيار ملفات أصغر.',
      errSend: 'عذراً، تعذّر إرسال طلبك الآن. حاول مجدداً بعد دقائق، أو تواصل معنا عبر واتساب أو البريد الإلكتروني:',
      noscript: 'يرجى تفعيل جافاسكربت في المتصفح للتقديم عبر الإنترنت، أو تواصل معنا عبر واتساب: ‎+60 11-7006 6150.',
      closedNote: 'التقديم على هذه الوظيفة مغلق حالياً.'
    }
  }
};
