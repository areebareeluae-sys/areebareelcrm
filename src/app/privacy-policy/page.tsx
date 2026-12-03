import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | Areeb Areel Corporation',
  description:
    'Privacy Policy for Areeb Areel Corporation (www.areebareelpropertices.com) outlining how we handle personal information, enquiries, and website services.',
};

const sections = [
  { id: 'about-this-policy', number: '1', title: 'About this policy' },
  { id: 'information-you-provide', number: '2', title: 'Information you provide' },
  { id: 'technical-information', number: '3', title: 'Technical information and cookies' },
  { id: 'how-we-use-information', number: '4', title: 'How we use information' },
  { id: 'website-ai-assistant', number: '5', title: 'Website AI assistant' },
  { id: 'when-we-share-information', number: '6', title: 'When we share information' },
  { id: 'whatsapp-maps-external', number: '7', title: 'WhatsApp, maps and external websites' },
  { id: 'international-handling', number: '8', title: 'International handling' },
  { id: 'how-long-we-keep', number: '9', title: 'How long we keep information' },
  { id: 'security', number: '10', title: 'Security' },
  { id: 'your-choices-and-requests', number: '11', title: 'Your choices and requests' },
  { id: 'childrens-information', number: '12', title: 'Children’s information' },
  { id: 'updates-to-this-policy', number: '13', title: 'Updates to this policy' },
  { id: 'contact-us', number: '14', title: 'Contact us' },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-800 scroll-smooth">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 mb-4">
            Draft for company review
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
            Privacy Policy
          </h1>
          <p className="mt-4 text-slate-300 text-sm sm:text-base">
            <span className="font-semibold text-white">Effective date:</span> [Insert publication date]
          </p>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="lg:grid lg:grid-cols-12 lg:gap-12">
          {/* Table of Contents (Sidebar) */}
          <aside className="lg:col-span-4 mb-10 lg:mb-0">
            <div className="lg:sticky lg:top-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4">
                On this page
              </h2>
              <nav aria-label="Privacy Policy Sections">
                <ul className="space-y-2.5 text-sm">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="flex items-start gap-2.5 text-slate-600 hover:text-slate-900 hover:translate-x-0.5 transition-all"
                      >
                        <span className="font-semibold text-slate-400 min-w-[1.25rem]">
                          {section.number}.
                        </span>
                        <span>{section.title}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </aside>

          {/* Policy Content */}
          <div className="lg:col-span-8 space-y-8">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-10 leading-relaxed">
              {/* 1. About this policy */}
              <section id="about-this-policy" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  1. About this policy
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>
                    Areeb Areel Corporation ("we", "us" or "our") respects your privacy. This policy explains how we handle personal information when you visit{' '}
                    <a
                      href="https://www.areebareelpropertices.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-900 font-medium underline underline-offset-4 hover:text-amber-700"
                    >
                      www.areebareelpropertices.com
                    </a>
                    , submit an enquiry, use our website's AI assistant, or communicate with our team about our services.
                  </p>
                  <p>
                    It covers website-related enquiries about Naseeb Homes, Sentosa Business Hub, architecture and construction, filling-station and related services, and Pakistan-UAE business advisory. Additional privacy information may be provided when you enter a formal transaction or service engagement.
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 2. Information you provide */}
              <section id="information-you-provide" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  2. Information you provide
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>
                    Our website enquiry form asks for your full name, email address, selected division and message. We also receive information you choose to share through email, telephone, WhatsApp or the AI assistant. This may include your telephone number, project preferences, property or design requirements, business details and correspondence with our team.
                  </p>
                  <p>
                    Please provide only information relevant to your enquiry. Do not submit CNIC or passport copies, passwords, payment-card details, or confidential financial or business documents through the general enquiry form or AI assistant. If documents are needed for a formal service, our team will explain the purpose and the appropriate submission method.
                  </p>
                  <p>
                    If you share another person's information, make sure you are authorised to do so and that they understand why you are sharing it.
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 3. Technical information and cookies */}
              <section id="technical-information" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  3. Technical information and cookies
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>
                    When your browser connects to our website, our hosting and technology providers may process technical information such as your IP address, browser and device type, requested pages, access times and error or security logs. This information supports website delivery, troubleshooting and security.
                  </p>
                  <p>
                    Third-party features, including embedded Google Maps, may use cookies or similar technologies and receive information about your browser, device and interaction with that feature. You can manage or delete cookies through your browser settings. Restricting cookies may affect some third-party features.
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 4. How we use information */}
              <section id="how-we-use-information" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  4. How we use information
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>We use information relevant to your interaction to:</p>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>Respond to enquiries and connect you with the appropriate division.</li>
                    <li>Provide requested project details, service information, quotations or appointments.</li>
                    <li>Follow up on requests, including a callback you have requested.</li>
                    <li>Coordinate services or specialist referrals you ask us to arrange.</li>
                    <li>Maintain relevant correspondence and service records.</li>
                    <li>Operate, troubleshoot and protect our website and communication systems.</li>
                    <li>Address complaints, prevent misuse and meet applicable legal obligations.</li>
                  </ul>
                  <p>
                    If we send promotional communications, we will obtain consent where required. You can ask us to stop promotional contact at any time. Necessary replies about an enquiry or ongoing service may still be sent.
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 5. Website AI assistant */}
              <section id="website-ai-assistant" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  5. Website AI assistant
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>
                    When you use the AI assistant, your messages and conversation context are sent to our website's chat service to generate a response. Any personal information you include forms part of that interaction. Technology providers supporting the service may process this information to operate the assistant.
                  </p>
                  <p>
                    Share only the information needed for your question. For a private discussion or a request involving sensitive documents, contact our team directly using the details below. You may also contact us to ask how your chat information is handled.
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 6. When we share information */}
              <section id="when-we-share-information" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  6. When we share information
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>We may share information with:</p>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>Authorised personnel responsible for your enquiry or service.</li>
                    <li>
                      Providers supporting website hosting, email, communications, technical support or AI chat, to the extent needed for their role.
                    </li>
                    <li>
                      Project representatives or qualified advisers involved in a service or referral you have requested, where sharing is necessary and authorised.
                    </li>
                    <li>
                      Authorities or professional advisers where disclosure is required by law or reasonably necessary to address fraud, legal claims or the protection of lawful rights.
                    </li>
                  </ul>
                  <p>
                    We limit information shared for a particular purpose to what is reasonably necessary. A specialist adviser or external organisation may provide its own privacy notice when it handles your information independently.
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 7. WhatsApp, maps and external websites */}
              <section id="whatsapp-maps-external" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  7. WhatsApp, maps and external websites
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>
                    Our website links to WhatsApp and social-media platforms and includes an embedded Google Map. When you use an external platform, its provider handles information under its own privacy policy. Information you send directly to our team through those channels is also handled by us as described in this policy.
                  </p>
                  <p>You can read the providers' policies at:</p>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>
                      <a
                        href="https://policies.google.com/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-900 font-medium underline underline-offset-4 hover:text-amber-700"
                      >
                        Google Privacy Policy
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://www.whatsapp.com/legal/privacy-policy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-900 font-medium underline underline-offset-4 hover:text-amber-700"
                      >
                        WhatsApp Privacy Policy
                      </a>
                    </li>
                  </ul>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 8. International handling */}
              <section id="international-handling" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  8. International handling
                </h2>
                <p className="text-slate-600">
                  Depending on the providers used or the advisory service you request, information may be processed outside Pakistan, including in connection with Pakistan-UAE business coordination. Where a proposed referral requires sharing personal documents internationally, we will explain the intended recipient and purpose before arranging the transfer and obtain permission where required.
                </p>
              </section>

              <hr className="border-slate-100" />

              {/* 9. How long we keep information */}
              <section id="how-long-we-keep" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  9. How long we keep information
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>
                    We keep personal information for as long as reasonably needed to handle the enquiry or service for which it was collected. Relevant factors include whether your request remains open, whether a service relationship continues, and whether records are needed for legal, accounting or dispute-resolution purposes.
                  </p>
                  <p>
                    When information is no longer needed, we will delete it or anonymise it, subject to applicable retention requirements. You can contact us to ask about the retention of records relating to your enquiry, including chat records.
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 10. Security */}
              <section id="security" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  10. Security
                </h2>
                <p className="text-slate-600">
                  We use reasonable organisational and technical measures appropriate to the information we handle to reduce the risk of unauthorised access, misuse, loss or disclosure. Access should be limited to people and providers who need the information for an authorised purpose. No internet transmission or storage system can guarantee complete security.
                </p>
              </section>

              <hr className="border-slate-100" />

              {/* 11. Your choices and requests */}
              <section id="your-choices-and-requests" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  11. Your choices and requests
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>
                    You may contact us to request access to information you have provided, correct inaccurate details, request deletion, or ask us to stop promotional communications. Depending on applicable law, you may have additional rights to object to or restrict certain uses of your information.
                  </p>
                  <p>
                    We may need to verify your identity before responding. Some records may need to be retained to meet legal obligations or resolve an ongoing matter; we will explain any applicable limitation. Withdrawing consent does not affect processing already carried out lawfully.
                  </p>
                  <p>
                    You can browse our public website without submitting an enquiry. If you do not provide the contact details or information needed for a requested response, we may be unable to assist with that request.
                  </p>
                </div>
              </section>

              <hr className="border-slate-100" />

              {/* 12. Children’s information */}
              <section id="childrens-information" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  12. Children’s information
                </h2>
                <p className="text-slate-600">
                  Our website's commercial enquiry services are intended for adults. If you believe a child has provided personal information through our website, contact us so we can review the matter and take appropriate action.
                </p>
              </section>

              <hr className="border-slate-100" />

              {/* 13. Updates to this policy */}
              <section id="updates-to-this-policy" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  13. Updates to this policy
                </h2>
                <p className="text-slate-600">
                  We may update this policy as our services, website features or information-handling practices change. The revised version will be posted on this page with its effective date. Where required, we will provide additional notice or obtain consent for a new use of information.
                </p>
              </section>

              <hr className="border-slate-100" />

              {/* 14. Contact us */}
              <section id="contact-us" className="scroll-mt-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  14. Contact us
                </h2>
                <div className="space-y-4 text-slate-600">
                  <p>For privacy questions or requests, please contact:</p>
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 sm:p-6 space-y-2 text-sm sm:text-base">
                    <p className="font-bold text-slate-900 text-base sm:text-lg">
                      Areeb Areel Corporation
                    </p>
                    <p>
                      <span className="font-medium text-slate-900">Email:</span>{' '}
                      <a
                        href="mailto:contact@areebareel.com?subject=Privacy%20Request"
                        className="text-slate-900 underline underline-offset-4 hover:text-amber-700"
                      >
                        contact@areebareel.com
                      </a>
                    </p>
                    <p>
                      <span className="font-medium text-slate-900">Telephone:</span>{' '}
                      <a
                        href="tel:+923294021917"
                        className="text-slate-900 hover:text-amber-700"
                      >
                        +92 329 4021917
                      </a>
                    </p>
                    <p>
                      <span className="font-medium text-slate-900">Address:</span> 34 MB Shabbir Sharif Road, DHA Phase 6, Lahore, Pakistan
                    </p>
                    <p>
                      <span className="font-medium text-slate-900">Website:</span>{' '}
                      <a
                        href="https://www.areebareelpropertices.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-900 underline underline-offset-4 hover:text-amber-700"
                      >
                        www.areebareelpropertices.com
                      </a>
                    </p>
                  </div>
                  <p className="text-sm text-slate-500">
                    Please use the subject line <span className="font-semibold text-slate-700">"Privacy Request"</span> when emailing us.
                  </p>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}