'use client';

import { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import { faqs } from '../lib/faq.js';

const ALLOWED = { ALLOWED_TAGS: ['p', 'strong', 'em', 'ul', 'ol', 'li', 'br'], ALLOWED_ATTR: [] };

export default function Faq() {
  // DOMPurify needs the browser's DOM, so sanitise after the page loads
  // and show plain text until then.
  const [clean, setClean] = useState(null);
  useEffect(() => {
    setClean(faqs.map((f) => DOMPurify.sanitize(f.a, ALLOWED)));
  }, []);

  return (
    <dl className="faq">
      {faqs.map((f, i) => (
        <div key={f.q}>
          <dt>{f.q}</dt>
          {clean ? (
            <dd dangerouslySetInnerHTML={{ __html: clean[i] }} />
          ) : (
            <dd>{f.a.replace(/<[^>]*>/g, '')}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}
