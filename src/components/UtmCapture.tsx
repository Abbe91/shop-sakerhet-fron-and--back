'use client';

import { useEffect } from 'react';

/** Capture utm_campaign from the landing URL into localStorage so checkout can attribute the order. */
export default function UtmCapture() {
  useEffect(() => {
    try {
      const c = new URLSearchParams(window.location.search).get('utm_campaign');
      if (c) localStorage.setItem('utm_campaign', c.slice(0, 60));
    } catch { /* ignore */ }
  }, []);
  return null;
}
