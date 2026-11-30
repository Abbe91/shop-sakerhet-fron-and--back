import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Ruler, SlidersHorizontal, FileCheck2, Truck, ShieldCheck, Factory, BadgeCheck, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getTranslations } from '@/lib/i18n';

const MODEL_IMAGES: Record<string, string | null> = {
  A: '/model-a.webp',
  B: '/model-b.webp',
  C: '/model-c.webp',
  E: null,
  F: null,
  K: null,
  S: null,
};

const CONFIGURABLE = ['A', 'B', 'C', 'E', 'F'] as const;

export default function HomePage() {
  const t = getTranslations('sv');
  const stepIcons = [Ruler, SlidersHorizontal, FileCheck2, Truck];
  const modelCodes = ['A', 'B', 'C', 'E', 'F', 'K', 'S'] as const;

  return (
    <>
      {/* Hero */}
      <section className="relative min-h-screen flex items-center overflow-hidden bg-background">
        <div
          className="absolute bottom-0 right-0 w-[700px] h-[700px] pointer-events-none"
          style={{ background: 'radial-gradient(circle at 80% 80%, hsl(356 85% 41% / 0.20) 0%, transparent 65%)' }}
        />
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.04]"
          style={{ backgroundImage: 'linear-gradient(hsl(0 0% 100% / 0.6) 1px, transparent 1px), linear-gradient(90deg, hsl(0 0% 100% / 0.6) 1px, transparent 1px)', backgroundSize: '64px 64px' }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-28 w-full">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-8 items-center">
            <div className="max-w-xl">
              <div className="flex items-center gap-3 mb-8">
                <div className="h-px w-10 bg-primary" />
                <span className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
                  {t.hero.eyebrow}
                </span>
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.05] mb-6">
                {t.hero.title}
              </h1>
              <p className="text-muted-foreground text-lg leading-relaxed mb-10">
                {t.hero.subtitle}
              </p>
              <div className="flex flex-wrap gap-4">
                <Button asChild size="lg">
                  <Link href="/konfigurator">
                    {t.hero.ctaConfigure}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/modeller">{t.hero.ctaModels}</Link>
                </Button>
              </div>
            </div>

            {/* Hero visual */}
            <div className="relative">
              <div
                className="absolute -inset-6 pointer-events-none"
                style={{ background: 'radial-gradient(circle at 60% 40%, hsl(356 85% 41% / 0.28) 0%, transparent 70%)' }}
              />
              <div className="relative rounded-2xl border border-white/10 bg-card/60 p-3 shadow-2xl backdrop-blur-sm">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                  <Image
                    src="/model-a.webp"
                    alt="Måttbeställt fönstergaller i stål från Säkerhetab"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent" />
                </div>
              </div>
              <div className="absolute -bottom-4 -left-4 flex items-center gap-2 rounded-xl border border-white/10 bg-card px-4 py-2.5 shadow-xl">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <span className="text-sm font-semibold text-white">Tillverkat i stål · {t.trust.warranty}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust bar */}
      <section className="border-t border-b border-border bg-card/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <ul className="grid grid-cols-2 md:grid-cols-5 gap-6 text-center">
            {[
              { icon: BadgeCheck, label: t.trust.since },
              { icon: ShieldCheck, label: t.trust.warranty },
              { icon: Factory, label: t.trust.madeInSweden },
              { icon: BadgeCheck, label: t.trust.fskatt },
              { icon: MapPin, label: t.trust.delivery },
            ].map((item) => (
              <li key={item.label} className="flex flex-col items-center gap-2">
                <item.icon className="w-6 h-6 text-primary" />
                <span className="text-xs text-muted-foreground uppercase tracking-wide leading-tight">
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="text-3xl md:text-4xl font-black text-white mb-12 text-center">
          {t.howItWorks.heading}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {t.howItWorks.steps.map((step, i) => {
            const Icon = stepIcons[i];
            return (
              <div key={step.title} className="bg-card border border-border rounded-lg p-6">
                <div className="flex items-center gap-3 mb-4">
                  <span className="flex items-center justify-center w-9 h-9 rounded-md bg-primary/10 text-primary">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{step.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Models */}
      <section className="border-t border-border bg-card/40 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <h2 className="text-3xl md:text-4xl font-black text-white mb-3">{t.models.heading}</h2>
            <p className="text-muted-foreground">{t.models.intro}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {modelCodes.map((code) => {
              const item = t.models.items[code];
              const img = MODEL_IMAGES[code];
              const isConfigurable = (CONFIGURABLE as readonly string[]).includes(code);
              return (
                <div
                  key={code}
                  className="group bg-card border border-border rounded-lg overflow-hidden hover:border-primary transition-colors flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-secondary flex items-center justify-center overflow-hidden">
                    {img ? (
                      <Image
                        src={img}
                        alt={item.name}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <span className="text-5xl font-black text-muted-foreground/40">{code}</span>
                    )}
                  </div>
                  <div className="p-6 flex flex-col flex-1">
                    <h3 className="text-lg font-bold text-white mb-1">{item.name}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-4 flex-1">
                      {item.short}
                    </p>
                    <Button asChild variant={isConfigurable ? 'default' : 'outline'} size="sm">
                      <Link href={isConfigurable ? `/konfigurator?modell=${code}` : `/offert?modell=${code}`}>
                        {isConfigurable ? t.models.configure : t.models.requestQuote}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden py-24">
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(circle at 50% 50%, hsl(356 85% 41% / 0.12) 0%, transparent 70%)' }}
        />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-5xl font-black text-white mb-4">{t.hero.title}</h2>
          <p className="text-muted-foreground text-lg mb-10">{t.hero.subtitle}</p>
          <Button asChild size="lg">
            <Link href="/konfigurator">
              {t.hero.ctaConfigure}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
