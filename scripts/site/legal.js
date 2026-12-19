/**
 * Privacy Policy and Terms of Service (EN + AR). Static legal content, not edited in the CMS.
 * Body is trusted HTML (h2/h3/p/ul/a). Arabic pages must stay free of Latin words except
 * the product names allowed in scripts/qa.js.
 */
const EFFECTIVE = '2026-12-19';
const EMAIL = 'nafeerdigital@gmail.com';
const GOOGLE_POLICY = 'https://developers.google.com/terms/api-services-user-data-policy';
const mail = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;

const LEGAL = {
  privacy: {
    en: {
      nav: 'Privacy',
      title: 'Privacy Policy',
      metaTitle: 'Privacy Policy | NAFEER DIGITAL',
      metaDesc: 'How NAFEER DIGITAL collects, uses, stores and protects personal data from website visitors, enquiries and internship applicants, including Google user data.',
      lead: 'How NAFEER DIGITAL collects, uses and protects your personal data when you visit nafeerdigital.com, contact us or apply for an internship.',
      effective: 'Effective date: 19 December 2026',
      body: `
<h2>1. Who we are</h2>
<p>NAFEER DIGITAL ("we", "us", "our") is a digital marketing agency. This policy applies to our website nafeerdigital.com and to the services and recruitment processes connected to it. For any privacy question or request, contact us at ${mail}.</p>

<h2>2. Information we collect</h2>
<h3>Website analytics</h3>
<p>We use <strong>Microsoft Clarity</strong> to understand how visitors use our website (for example pages viewed, clicks, scrolling and general device and browser information). Clarity uses cookies and similar technologies and processes this data on our behalf under Microsoft's privacy terms. We use <strong>Google Search Console</strong> to see how our website appears in Google Search results (search queries, impressions and clicks in aggregate); Search Console does not place cookies on your device. Our hosting provider also keeps standard technical server logs (such as IP address and request time) for security and reliability.</p>
<h3>Contact and enquiry forms</h3>
<p>When you use an enquiry form on our website, the details you enter (name, email, and optionally phone, company, service and message) are saved in our secure admin system, together with the page you sent it from and, if present, the campaign information in the link you followed (such as the source or campaign name). The form then prepares a message that you can send to us by WhatsApp or email. Only authorised NAFEER DIGITAL staff can see enquiries. We use them only to reply to you and to provide the services you ask about, and we delete them when they are no longer needed for that, or earlier if you ask us.</p>
<h3>Internship and careers applications</h3>
<p>When you apply for an internship we collect your name, email address, phone number, CV, photo and motivation statement, and optionally your country, LinkedIn profile and portfolio link. We use this information only to assess your application, contact you about it, and arrange interviews or assessments.</p>

<h2>3. How we store applications and how long we keep them</h2>
<p>Applications are stored securely in our admin system, which runs on Supabase, with access controls and encrypted connections. They are accessed only by authorised NAFEER DIGITAL recruitment staff. We keep applications for up to 12 months and then delete them, unless you ask us to delete your application earlier by emailing ${mail}.</p>

<h2>4. Google user data</h2>
<p>Our internal admin system connects to a Google account through Google OAuth so that NAFEER DIGITAL staff can, solely for recruitment, send emails to candidates through Gmail and create Google Calendar events with Google Meet links to schedule interviews. This connection is used only by authorised NAFEER DIGITAL staff and only for these purposes. The access we request is limited to sending email and creating and managing calendar events; we do not read your mailbox.</p>
<ul>
<li>Google user data is not sold.</li>
<li>Google user data is not used for advertising, and is not used to build profiles for advertising.</li>
<li>Google user data is not shared with anyone, except as needed to schedule an interview or send a message to the candidate concerned, to comply with the law, or to protect our rights and security.</li>
<li>Access tokens are stored encrypted and can be revoked at any time from the Google account settings.</li>
</ul>
<p>NAFEER DIGITAL's use and transfer to any other app of information received from Google APIs will adhere to the <a href="${GOOGLE_POLICY}" target="_blank" rel="noopener">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>

<h2>5. Cookies</h2>
<p>Our website uses cookies and similar technologies only for analytics through Microsoft Clarity, to understand and improve how the website is used. We do not use advertising cookies. You can block or delete cookies in your browser settings; the website will continue to work.</p>

<h2>6. Sharing your information</h2>
<p>We do not sell your personal data. We share it only with service providers that help us run the website and our recruitment process (such as our hosting provider, Supabase, Microsoft and Google), only as far as they need it to provide their service to us, or when the law requires it.</p>

<h2>7. Security</h2>
<p>We protect personal data with appropriate technical and organisational measures, including encrypted connections, restricted role-based access, multi-factor sign-in for administrators and activity logging. No method of transmission or storage is completely secure, but we work to protect your information and act promptly on any issue.</p>

<h2>8. Your rights</h2>
<p>You can ask us to access, correct or delete the personal data we hold about you, or to withdraw an application, by emailing ${mail}. We will respond within a reasonable time and may need to confirm your identity first.</p>

<h2>9. Changes to this policy</h2>
<p>We may update this policy from time to time. The latest version will always be on this page with its effective date. Significant changes will be highlighted on our website.</p>

<h2>10. Contact</h2>
<p>NAFEER DIGITAL · ${mail} · nafeerdigital.com</p>`
    },
    ar: {
      nav: 'الخصوصية',
      title: 'سياسة الخصوصية',
      metaTitle: 'سياسة الخصوصية | نفير الرقمي',
      metaDesc: 'كيف تجمع وكالة نفير الرقمي البيانات الشخصية لزوار الموقع وأصحاب الاستفسارات والمتقدمين للتدريب وتستخدمها وتحفظها وتحميها، بما في ذلك بيانات مستخدمي Google.',
      lead: 'كيف تجمع وكالة نفير الرقمي بياناتك الشخصية وتستخدمها وتحميها عند زيارتك لموقعنا أو تواصلك معنا أو تقدّمك لبرنامج التدريب.',
      effective: 'تاريخ السريان: ١٩ ديسمبر ٢٠٢٦',
      body: `
<h2>١. من نحن</h2>
<p>نفير الرقمي (NAFEER DIGITAL) ("نحن" أو "لنا") وكالة تسويق رقمي. تسري هذه السياسة على موقعنا nafeerdigital.com وعلى الخدمات وإجراءات التوظيف المرتبطة به. لأي سؤال أو طلب يتعلق بالخصوصية تواصل معنا عبر ${mail}.</p>

<h2>٢. المعلومات التي نجمعها</h2>
<h3>تحليلات الموقع</h3>
<p>نستخدم <strong>Microsoft Clarity</strong> لفهم طريقة استخدام الزوار لموقعنا (مثل الصفحات التي تمت زيارتها والنقرات والتمرير ومعلومات عامة عن الجهاز والمتصفح). تستخدم هذه الأداة ملفات تعريف الارتباط وتقنيات مشابهة، وتعالج هذه البيانات نيابةً عنا وفق شروط الخصوصية لدى مايكروسوفت. ونستخدم <strong>Google Search Console</strong> لمعرفة كيفية ظهور موقعنا في نتائج بحث جوجل (عبارات البحث ومرات الظهور والنقرات بشكل إجمالي)، ولا تضع هذه الأداة ملفات تعريف ارتباط على جهازك. كما يحتفظ مزوّد الاستضافة بسجلات تقنية قياسية (مثل عنوان الإنترنت ووقت الطلب) لأغراض الأمان والاستقرار.</p>
<h3>نماذج التواصل والاستفسار</h3>
<p>عند استخدامك لنموذج الاستفسار في موقعنا، تُحفظ البيانات التي تُدخلها (الاسم والبريد الإلكتروني، واختياريًا الهاتف والشركة والخدمة والرسالة) في نظام الإدارة الآمن الخاص بنا، مع الصفحة التي أرسلتها منها، وبيانات الحملة الموجودة في الرابط الذي وصلت عبره إن وُجدت (مثل مصدر الزيارة أو اسم الحملة). ثم يجهّز النموذج رسالة يمكنك إرسالها إلينا عبر واتساب أو البريد الإلكتروني. ولا يطّلع على الاستفسارات إلا موظفو نفير الرقمي المخوّلون، ولا نستخدمها إلا للرد عليك وتقديم الخدمات التي تسأل عنها، ونحذفها عندما لا تعود لازمة لذلك، أو قبل ذلك إذا طلبت منا.</p>
<h3>طلبات التدريب والتوظيف</h3>
<p>عند تقدّمك لبرنامج التدريب نجمع اسمك وبريدك الإلكتروني ورقم هاتفك وسيرتك الذاتية وصورتك ورسالة الدافع، واختياريًا بلدك وحسابك على LinkedIn ورابط أعمالك. ولا نستخدم هذه المعلومات إلا لتقييم طلبك والتواصل معك بشأنه وترتيب المقابلات أو التقييمات.</p>

<h2>٣. كيف نحفظ الطلبات ومدة الاحتفاظ بها</h2>
<p>تُحفظ الطلبات بأمان في نظام الإدارة الخاص بنا الذي يعمل على منصة Supabase، مع ضوابط للوصول واتصالات مشفّرة، ولا يطّلع عليها إلا موظفو التوظيف المخوّلون في نفير الرقمي. نحتفظ بالطلبات مدةً أقصاها ١٢ شهرًا ثم نحذفها، ما لم تطلب حذف طلبك قبل ذلك بمراسلتنا على ${mail}.</p>

<h2>٤. بيانات مستخدمي Google</h2>
<p>يتصل نظام الإدارة الداخلي لدينا بحساب Google عبر خدمة تسجيل الدخول المعتمدة من Google، لكي يتمكن موظفو نفير الرقمي، لأغراض التوظيف حصرًا، من إرسال رسائل البريد الإلكتروني إلى المرشحين عبر Gmail وإنشاء مواعيد في تقويم Google مع روابط Google Meet لجدولة المقابلات. ولا يستخدم هذا الاتصال إلا موظفو نفير الرقمي المخوّلون ولهذه الأغراض فقط. ويقتصر الإذن الذي نطلبه على إرسال البريد وإنشاء مواعيد التقويم وإدارتها، ولا نقرأ صندوق بريدك.</p>
<ul>
<li>لا تُباع بيانات مستخدمي Google.</li>
<li>لا تُستخدم بيانات مستخدمي Google للإعلانات، ولا لبناء ملفات تعريفية لأغراض إعلانية.</li>
<li>لا تُشارك بيانات مستخدمي Google مع أي جهة، إلا بالقدر اللازم لجدولة مقابلة أو إرسال رسالة إلى المرشح المعني، أو للامتثال للقانون، أو لحماية حقوقنا وأمننا.</li>
<li>تُحفظ رموز الوصول مشفّرة، ويمكن إلغاؤها في أي وقت من إعدادات حساب Google.</li>
</ul>
<p>يلتزم استخدام نفير الرقمي للمعلومات التي تتلقاها من واجهات برمجة تطبيقات Google، ونقلها إلى أي تطبيق آخر، بـ<a href="${GOOGLE_POLICY}" target="_blank" rel="noopener">سياسة بيانات المستخدمين لخدمات واجهات برمجة تطبيقات Google</a>، بما في ذلك متطلبات الاستخدام المحدود.</p>

<h2>٥. ملفات تعريف الارتباط</h2>
<p>يستخدم موقعنا ملفات تعريف الارتباط والتقنيات المشابهة للتحليلات فقط عبر Microsoft Clarity، لفهم طريقة استخدام الموقع وتحسينه. ولا نستخدم ملفات تعريف ارتباط إعلانية. يمكنك حظر ملفات تعريف الارتباط أو حذفها من إعدادات متصفحك، وسيستمر الموقع في العمل.</p>

<h2>٦. مشاركة معلوماتك</h2>
<p>لا نبيع بياناتك الشخصية. ولا نشاركها إلا مع مزوّدي الخدمات الذين يساعدوننا في تشغيل الموقع وإجراءات التوظيف (مثل مزوّد الاستضافة ومنصة Supabase ومايكروسوفت وجوجل)، وبالقدر الذي يحتاجونه لتقديم خدمتهم لنا فقط، أو عندما يُلزمنا القانون بذلك.</p>

<h2>٧. الأمان</h2>
<p>نحمي البيانات الشخصية بإجراءات تقنية وتنظيمية مناسبة، منها الاتصالات المشفّرة والوصول المقيّد حسب الأدوار والتحقق متعدد العوامل للمشرفين وتسجيل الأنشطة. ولا توجد وسيلة نقل أو تخزين آمنة تمامًا، لكننا نعمل على حماية معلوماتك ونتعامل فورًا مع أي مشكلة.</p>

<h2>٨. حقوقك</h2>
<p>يمكنك أن تطلب الاطلاع على بياناتك الشخصية التي نحتفظ بها أو تصحيحها أو حذفها، أو سحب طلبك، بمراسلتنا على ${mail}. وسنرد خلال مدة معقولة، وقد نحتاج إلى التحقق من هويتك أولًا.</p>

<h2>٩. التغييرات على هذه السياسة</h2>
<p>قد نحدّث هذه السياسة من وقت لآخر. وستجد أحدث نسخة دائمًا في هذه الصفحة مع تاريخ سريانها، وسننبّه إلى التغييرات الجوهرية في موقعنا.</p>

<h2>١٠. التواصل</h2>
<p>نفير الرقمي · ${mail} · nafeerdigital.com</p>`
    }
  },
  terms: {
    en: {
      nav: 'Terms',
      title: 'Terms of Service',
      metaTitle: 'Terms of Service | NAFEER DIGITAL',
      metaDesc: 'The terms for using the NAFEER DIGITAL website and applying for our unpaid remote internships, including intellectual property, liability and contact details.',
      lead: 'The terms that apply when you use nafeerdigital.com or apply for an internship with NAFEER DIGITAL.',
      effective: 'Effective date: 19 December 2026',
      body: `
<h2>1. About these terms</h2>
<p>These terms apply to your use of nafeerdigital.com, operated by NAFEER DIGITAL, a digital marketing agency. By using the website you agree to these terms. If you do not agree, please do not use the website.</p>

<h2>2. Using the website</h2>
<p>You may use the website for lawful purposes only. You must not misuse it, attempt to gain unauthorised access to any part of it (including our admin system), interfere with its operation, or submit false, misleading or harmful information. Content on the website is general information and does not constitute professional advice for your specific situation.</p>

<h2>3. Internships</h2>
<p>Our internships are unpaid, remote and last three months. Submitting an application does not guarantee an interview, a place on the internship or any employment. Completing an internship does not guarantee a job offer. Places are limited and selection is at our discretion. Any certificate or recommendation letter depends on successfully completing the internship.</p>

<h2>4. Intellectual property</h2>
<p>All content on the website, including text, graphics, logos, images and design, belongs to NAFEER DIGITAL or its licensors and is protected by intellectual property laws. You may view and share links to our pages, but you may not copy, reproduce or reuse our content for commercial purposes without our written permission. Client names and work samples are shown with permission and remain the property of their owners.</p>

<h2>5. Third-party links</h2>
<p>The website may link to third-party websites and services such as WhatsApp, LinkedIn or Google. We are not responsible for their content or practices.</p>

<h2>6. Limitation of liability</h2>
<p>The website is provided "as is" without warranties of any kind. To the fullest extent permitted by law, NAFEER DIGITAL is not liable for any indirect, incidental or consequential loss arising from your use of the website or reliance on its content. Nothing in these terms excludes liability that cannot be excluded by law.</p>

<h2>7. Privacy</h2>
<p>Our <a href="/en/privacy/">Privacy Policy</a> explains how we handle your personal data.</p>

<h2>8. Changes</h2>
<p>We may update these terms from time to time. The latest version will always be on this page with its effective date.</p>

<h2>9. Governing law and contact</h2>
<p>These terms are governed by the laws of Malaysia, where NAFEER DIGITAL is based. For any question about these terms, contact us at ${mail}.</p>`
    },
    ar: {
      nav: 'الشروط',
      title: 'شروط الخدمة',
      metaTitle: 'شروط الخدمة | نفير الرقمي',
      metaDesc: 'شروط استخدام موقع نفير الرقمي والتقدّم لبرامج التدريب عن بُعد غير المدفوعة، بما في ذلك الملكية الفكرية وحدود المسؤولية وبيانات التواصل.',
      lead: 'الشروط التي تسري عند استخدامك لموقع nafeerdigital.com أو تقدّمك لبرنامج التدريب لدى نفير الرقمي.',
      effective: 'تاريخ السريان: ١٩ ديسمبر ٢٠٢٦',
      body: `
<h2>١. عن هذه الشروط</h2>
<p>تسري هذه الشروط على استخدامك لموقع nafeerdigital.com الذي تديره نفير الرقمي، وهي وكالة تسويق رقمي. باستخدامك للموقع فإنك توافق على هذه الشروط، وإن لم توافق عليها فيُرجى عدم استخدام الموقع.</p>

<h2>٢. استخدام الموقع</h2>
<p>يجوز لك استخدام الموقع للأغراض المشروعة فقط. ولا يجوز لك إساءة استخدامه، أو محاولة الوصول غير المصرّح به إلى أي جزء منه (بما في ذلك نظام الإدارة)، أو التدخل في عمله، أو تقديم معلومات كاذبة أو مضلّلة أو ضارة. والمحتوى المنشور في الموقع معلومات عامة ولا يُعد استشارة مهنية لحالتك الخاصة.</p>

<h2>٣. برامج التدريب</h2>
<p>برامج التدريب لدينا غير مدفوعة، وتتم عن بُعد، ومدتها ثلاثة أشهر. ولا يضمن تقديم الطلب الحصول على مقابلة أو مقعد في البرنامج أو أي وظيفة، كما لا يضمن إتمام التدريب الحصول على عرض عمل. المقاعد محدودة والاختيار وفق تقديرنا. ويتوقف الحصول على أي شهادة أو خطاب توصية على إتمام التدريب بنجاح.</p>

<h2>٤. الملكية الفكرية</h2>
<p>جميع محتويات الموقع، بما فيها النصوص والرسومات والشعارات والصور والتصميم، مملوكة لنفير الرقمي أو للجهات المرخِّصة لها، وتحميها قوانين الملكية الفكرية. يمكنك تصفّح صفحاتنا ومشاركة روابطها، لكن لا يجوز لك نسخ محتوانا أو إعادة إنتاجه أو استخدامه لأغراض تجارية دون إذن كتابي منا. وتُعرض أسماء العملاء ونماذج الأعمال بإذن أصحابها وتبقى ملكًا لهم.</p>

<h2>٥. روابط الجهات الأخرى</h2>
<p>قد يحتوي الموقع على روابط لمواقع وخدمات تابعة لجهات أخرى مثل واتساب وLinkedIn وGoogle، ولسنا مسؤولين عن محتواها أو ممارساتها.</p>

<h2>٦. حدود المسؤولية</h2>
<p>يُقدَّم الموقع "كما هو" دون أي ضمانات. وإلى أقصى حد يسمح به القانون، لا تتحمل نفير الرقمي المسؤولية عن أي خسارة غير مباشرة أو عرضية أو تبعية تنشأ عن استخدامك للموقع أو اعتمادك على محتواه. ولا يستبعد أي شيء في هذه الشروط المسؤولية التي لا يجوز استبعادها قانونًا.</p>

<h2>٧. الخصوصية</h2>
<p>توضح <a href="/ar/privacy/">سياسة الخصوصية</a> كيف نتعامل مع بياناتك الشخصية.</p>

<h2>٨. التغييرات</h2>
<p>قد نحدّث هذه الشروط من وقت لآخر، وستجد أحدث نسخة دائمًا في هذه الصفحة مع تاريخ سريانها.</p>

<h2>٩. القانون الحاكم والتواصل</h2>
<p>تخضع هذه الشروط لقوانين ماليزيا، حيث يقع مقر نفير الرقمي. ولأي سؤال حول هذه الشروط تواصل معنا عبر ${mail}.</p>`
    }
  }
};

module.exports = { LEGAL, EFFECTIVE };
