// FAQ answers as the clinic's content editor writes them (simple HTML).
// They are sanitised with DOMPurify before display (finding F3 covers
// keeping that library up to date).
export const faqs = [
  {
    q: 'Do I need a referral?',
    a: '<p>No. You can book directly. If your insurer needs a referral, bring it to your <strong>first visit</strong>.</p>',
  },
  {
    q: 'How long is a first appointment?',
    a: '<p>About 45 minutes, including an assessment and a home exercise plan.</p>',
  },
  {
    q: 'What should I wear?',
    a: '<p>Loose, comfortable clothes that let us see the area we are treating.</p>',
  },
  {
    q: 'Can I cancel or move my booking?',
    a: '<p>Yes. Please give us <em>24 hours</em> notice so we can offer the time to someone else.</p>',
  },
];
