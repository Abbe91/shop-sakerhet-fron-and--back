'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Menu, X, Phone, ShoppingCart, User } from 'lucide-react';
import { getTranslations } from '@/lib/i18n';
import { phoneHref } from '@/lib/contact';
import { useCart } from '@/components/cart/CartProvider';

export default function Header() {
  const t = getTranslations('sv');
  const { totals, hydrated } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { href: '/modeller', label: t.nav.models },
    { href: '/konfigurator', label: t.nav.configurator },
    { href: '/sa-fungerar-det', label: t.nav.howItWorks },
    { href: '/om-oss', label: t.nav.about },
    { href: '/faq', label: t.nav.faq },
    { href: '/kontakt', label: t.nav.contact },
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-[#0B0B0B]/95 backdrop-blur-md border-b border-white/5 shadow-lg'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link href="/" className="group" aria-label="Säkerhetab – hem">
            <Image
              src="/Logo_galler.png"
              alt="Säkerhetab"
              width={339}
              height={164}
              priority
              className="h-[56px] lg:h-[68px] w-auto transition-transform group-hover:scale-105"
            />
          </Link>

          <nav className="hidden lg:flex items-center gap-8" aria-label="Huvudmeny">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm transition-colors relative after:absolute after:bottom-[-4px] after:left-0 after:h-[2px] after:bg-primary after:transition-all ${
                  pathname === link.href
                    ? 'text-white after:w-full'
                    : 'text-gray-300 hover:text-white after:w-0 hover:after:w-full'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/konto"
              className="hidden sm:flex items-center justify-center w-9 h-9 rounded-lg border border-white/10 text-gray-300 hover:text-white hover:border-white/20 transition-all"
              aria-label={t.nav.account}
            >
              <User className="w-4 h-4" />
            </Link>
            <Link
              href="/varukorg"
              className="relative flex items-center justify-center w-9 h-9 rounded-lg border border-white/10 text-gray-300 hover:text-white hover:border-white/20 transition-all"
              aria-label={t.nav.cart}
            >
              <ShoppingCart className="w-4 h-4" />
              {hydrated && totals.count > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                  {totals.count}
                </span>
              )}
            </Link>

            <Link
              href="/konfigurator"
              className="hidden sm:inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-all hover:shadow-lg hover:shadow-primary/20"
            >
              {t.hero.ctaConfigure}
            </Link>

            <a
              href={phoneHref}
              className="lg:hidden flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 border border-primary/30"
              aria-label="Ring oss"
            >
              <Phone className="w-4 h-4 text-primary" />
            </a>

            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="lg:hidden text-white p-2"
              aria-label={menuOpen ? t.common.close : 'Meny'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div className="lg:hidden bg-[#0B0B0B]/98 backdrop-blur-md border-t border-white/5">
          <div className="px-4 py-4 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`block px-4 py-3 rounded-lg transition-colors ${
                  pathname === link.href
                    ? 'text-white bg-white/5'
                    : 'text-gray-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/konfigurator"
              onClick={() => setMenuOpen(false)}
              className="block mt-2 text-center px-4 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
            >
              {t.hero.ctaConfigure}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
