import { ArrowLeft, ArrowUpRight, Scale, ShieldCheck, Store, Users, AlertTriangle, Mail } from 'lucide-react';

type Props = { onBack: () => void };

const sections = [
  { id: 'acceptance', title: '1. Acceptance of these terms', body: 'By accessing or using Calabar Connect City, you agree to these Terms of Service and to follow applicable laws. If you do not agree, do not use the platform. If you use the platform for a business or organisation, you confirm that you are authorised to accept these terms on its behalf.' },
  { id: 'eligibility', title: '2. Eligibility and accounts', body: 'You must be legally capable of entering into a binding agreement to create and use an account. Keep your sign-in details secure, provide information that is accurate and current, and tell us promptly if you believe someone has accessed your account without permission. You are responsible for activity carried out through your account, except where applicable law says otherwise.' },
  { id: 'platform', title: '3. What the platform provides', body: 'Calabar Connect City is a digital community and discovery platform. It allows people to discover products and services, publish marketplace listings, connect with other members, participate in groups and conversations, and explore jobs and other opportunities. Features may change, be added, or be withdrawn as the platform develops.' },
  { id: 'marketplace', title: '4. Marketplace transactions', body: 'The platform helps buyers and sellers find one another. Unless a feature expressly says otherwise, Calabar Connect City is not the seller, buyer, payment processor, delivery company, guarantor, or agent for either party. Buyers and sellers arrange payment, collection, delivery, returns, and other transaction details directly with each other. We do not currently promise escrow, payment protection, refunds, delivery insurance, or that a transaction will be completed. Check the item, seller, price, terms, and payment details independently before committing or sending money.' },
  { id: 'seller', title: '5. Seller and listing responsibilities', body: 'If you publish a listing, you must have the right to offer the item or service and must describe it honestly. Keep prices, availability, location, photos, and other material details accurate and up to date. Do not post misleading, duplicate, fraudulent, unlawful, stolen, counterfeit, unsafe, or prohibited goods or services. Respond honestly to enquiries and honour commitments you make directly to buyers. We may remove listings that breach these terms or create risk for members.' },
  { id: 'community', title: '6. Community conduct', body: 'Treat other members respectfully. Do not harass, threaten, bully, impersonate, stalk, discriminate against, exploit, or deliberately deceive anyone. Do not publish another person’s private information without a lawful basis or their permission. Do not use the platform for spam, scams, phishing, manipulation, or unauthorised advertising. Do not upload content that is unlawful, threatening, hateful, sexually exploitative, or infringes another person’s rights.' },
  { id: 'content', title: '7. Your content and permissions', body: 'You retain ownership of content you create and submit, subject to rights belonging to others. By submitting content, you give Calabar Connect City a non-exclusive, worldwide, royalty-free permission to host, store, reproduce, display, and distribute that content only as reasonably necessary to operate, secure, improve, and promote the platform and the features you choose to use. You confirm that you have the rights and permissions needed to submit it. You can remove content you control, although copies may remain temporarily in backups, records, or where retention is required by law or needed to resolve a dispute or enforce these terms.' },
  { id: 'identity', title: '8. Identity checks and verification', body: 'Some features may require identity or business information to help us review an account. Submit only genuine, accurate information and only documents belonging to you or that you are authorised to provide. A verification badge means that a review step has been completed; it is not a guarantee of a person’s character, business quality, product authenticity, financial reliability, or future conduct. Members should still make their own checks.' },
  { id: 'opportunities', title: '9. Jobs and opportunities', body: 'Job and opportunity posts are provided for discovery and do not constitute an endorsement, employment offer, or guarantee by Calabar Connect City. Applicants and publishers are responsible for checking the identity of the other party, the legitimacy of an opportunity, and any terms before sharing documents, paying fees, or making commitments. Be cautious of requests for money, passwords, one-time codes, or sensitive information.' },
  { id: 'safety', title: '10. Reporting and platform enforcement', body: 'Use the available report, block, and support features to tell us about suspected scams, harmful conduct, or content that breaches these terms. We may review reports, restrict access, remove content, suspend or close accounts, or preserve relevant information where reasonably necessary to protect members, operate the platform, comply with law, or enforce these terms. We cannot guarantee that every report will result in a particular outcome or that every harmful activity will be detected.' },
  { id: 'privacy', title: '11. Privacy and personal information', body: 'Our separate Privacy Policy will explain in detail how personal information and identity documents are collected, used, stored, shared, and protected. Use of the platform is also subject to that policy once published. Do not post identity numbers, passwords, bank details, private contact information, or other sensitive information publicly.' },
  { id: 'availability', title: '12. Availability and third-party services', body: 'We work to keep the platform available and secure, but we do not promise uninterrupted or error-free access. The platform may be unavailable for maintenance, updates, security measures, network issues, or events outside our control. Some features may rely on third-party services; those services may have their own terms and privacy practices.' },
  { id: 'liability', title: '13. Disclaimers and responsibility', body: 'You use the platform at your own discretion and are responsible for your interactions and transactions with other members. To the extent permitted by applicable law, the platform is provided on an “as available” basis and we do not warrant the accuracy of member content, the quality or safety of listed goods or services, the identity or conduct of other members, or the outcome of a transaction. Nothing in these terms excludes or limits a right or liability that cannot lawfully be excluded or limited.' },
  { id: 'changes', title: '14. Changes, suspension, and termination', body: 'We may update these terms as the platform or applicable law changes. We will update the date shown on this page when we make a revision. Where a change materially affects members, we will take reasonable steps to bring it to their attention. You may stop using the platform at any time. We may restrict or end access where these terms are breached, where required by law, or where necessary to protect the platform or its members.' },
  { id: 'law', title: '15. Governing law and contact', body: 'These terms are intended to be interpreted under the laws of the Federal Republic of Nigeria, subject to any mandatory rights or protections that apply to you. Any dispute will be handled by a court with proper jurisdiction, unless applicable law requires another process. For questions or complaints about these terms, contact Princewillobongha@gmail.com.' },
];

export default function TermsOfService({ onBack }: Props) {
  return (
    <main className="legal-fullscreen" aria-label="Terms of Service">
      <header className="legal-header">
        <button type="button" className="legal-back" onClick={onBack}><ArrowLeft size={17}/> Back to platform</button>
        <span className="legal-brand">CALABAR CONNECT CITY</span>
      </header>
      <section className="legal-hero">
        <div className="legal-hero-icon"><Scale size={28}/></div>
        <span className="legal-eyebrow">PLATFORM TERMS</span>
        <h1>Terms of Service</h1>
        <p>Clear rules for using the platform, connecting with people, and participating in the marketplace.</p>
        <div className="legal-meta"><span>Effective date: 23 December 2026</span><span>Last reviewed: 23 December 2026</span></div>
      </section>
      <div className="legal-layout">
        <aside className="legal-aside">
          <strong>ON THIS PAGE</strong>
          <a href="#acceptance">Using the platform</a>
          <a href="#marketplace">Marketplace transactions</a>
          <a href="#seller">Seller responsibilities</a>
          <a href="#community">Community conduct</a>
          <a href="#identity">Identity checks</a>
          <a href="#safety">Reports and enforcement</a>
          <a href="#privacy">Privacy</a>
          <a href="#law">Governing law</a>
        </aside>
        <div className="legal-content">
          <div className="legal-notice"><ShieldCheck size={19}/><p><strong>Please read these terms carefully.</strong> They explain what members can expect from the platform and what we expect from members.</p></div>
          {sections.map(section => <section className="legal-section" id={section.id} key={section.id}><h2>{section.title}</h2><p>{section.body}</p></section>)}
          <div className="legal-contact-card"><div className="legal-contact-icon"><Mail size={20}/></div><div><strong>Need clarification?</strong><p>Contact our team if you have a question about these terms.</p><a href="mailto:Princewillobongha@gmail.com">Email platform support <ArrowUpRight size={14}/></a></div></div>
          <div className="legal-review-note"><AlertTriangle size={16}/><span>This is a working platform policy draft and should receive review by a qualified Nigerian legal professional before it is treated as the final legal terms.</span></div>
        </div>
      </div>
      <footer className="legal-footer"><span>© 2026 Calabar Connect City</span><span>Built for local discovery across Nigeria.</span><button type="button" onClick={onBack}>Return to platform</button></footer>
    </main>
  );
}
