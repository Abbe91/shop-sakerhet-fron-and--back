import Link from 'next/link';
import { Construction } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Themed placeholder for routes that are real navigation targets but are built in a
 * later phase. Keeps the shell navigable (no 404s) while clearly marking unfinished work.
 */
export default function PagePlaceholder({
  title,
  description,
  phase,
}: {
  title: string;
  description: string;
  phase: string;
}) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-xl text-center pt-24 pb-16">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10 text-primary mb-6">
          <Construction className="w-7 h-7" />
        </span>
        <h1 className="text-3xl md:text-4xl font-black text-white mb-4">{title}</h1>
        <p className="text-muted-foreground leading-relaxed mb-8">{description}</p>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/70 mb-8">
          Byggs i {phase}
        </p>
        <Button asChild variant="outline">
          <Link href="/">Till startsidan</Link>
        </Button>
      </div>
    </div>
  );
}
