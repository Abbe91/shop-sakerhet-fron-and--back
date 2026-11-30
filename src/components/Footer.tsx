import Link from 'next/link';
import Image from 'next/image';
import { Mail, Phone, ExternalLink } from 'lucide-react';
import { getTranslations } from '@/lib/i18n';
import { phoneHref, phoneDisplay, email } from '@/lib/contact';
import { company } from '@/lib/config/company';
import NewsletterSignup from '@/components/NewsletterSignup';

export default function Footer() {
  const t = getTranslations('sv');

  const shopLinks = [
    { href: '/modeller', label: t.nav.models },
    { href: '/konfigurator', label: t.nav.configurator },
    { href: '/sa-fungerar-det', label: t.nav.howItWorks },
    { href: '/faq', label: 'Vanliga frågor' },
    { href: '/spara', label: 'Spåra order' },
    { href: '/om-oss', label: t.nav.about },
    { href: '/kontakt', label: t.nav.contact },
  ];

  const legalLinks = [
    { href: '/kopvillkor', label: t.legal.terms },
    { href: '/leverans', label: t.legal.delivery },
    { href: '/garanti', label: t.legal.warranty },
    { href: '/integritetspolicy', label: t.legal.privacy },
    { href: '/cookies', label: t.legal.cookies },
    { href: '/returpolicy', label: t.legal.returns },
  ];

  return (
    <footer className="bg-[#050505] border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="md:col-span-1">
            <div className="mb-4">
              <Image
                src="/Logo_galler.png"
                alt="Säkerhetab"
                width={339}
                height={164}
                className="h-[64px] w-auto"
              />
            </div>
            <p className="text-gray-400 text-sm leading-relaxed max-w-xs">{t.footer.tagline}</p>
            <a
              href={company.mainSiteUrl}
              className="mt-4 inline-flex items-center gap-1.5 text-gray-400 hover:text-white text-sm transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-primary" />
              {t.footer.backToMain}
            </a>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">
              {t.footer.quickLinks}
            </h3>
            <ul className="space-y-2.5">
              {shopLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-gray-400 hover:text-white text-sm transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">
              {t.footer.legal}
            </h3>
            <ul className="space-y-2.5">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-gray-400 hover:text-white text-sm transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">
              {t.footer.contact}
            </h3>
            <div className="space-y-3">
              <a
                href={`mailto:${email}`}
                className="flex items-center gap-2.5 text-gray-400 hover:text-white text-sm transition-colors"
              >
                <Mail className="w-4 h-4 text-primary" />
                {email}
              </a>
              <a
                href={phoneHref}
                className="flex items-center gap-2.5 text-gray-400 hover:text-white text-sm transition-colors"
              >
                <Phone className="w-4 h-4 text-primary" />
                {phoneDisplay}
              </a>
              <p className="text-gray-500 text-xs leading-relaxed pt-2">
                {t.footer.installationNote}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/5 max-w-md">
          <NewsletterSignup />
        </div>

        <div className="mt-12 pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p className="text-gray-400 text-xs">
            &copy; {new Date().getFullYear()} {company.brandName}. {t.footer.rights}
          </p>
          <p className="text-gray-500 text-xs">
            {company.parentCompany} · Erfarenhet sedan {company.since}
          </p>
        </div>
      </div>
    </footer>
  );
}
