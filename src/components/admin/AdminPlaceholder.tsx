import PageHeader from '@/components/admin/ui/PageHeader';
import Panel from '@/components/admin/ui/Panel';

export default function AdminPlaceholder({ title, note }: { title: string; note: string }) {
  return (
    <div className="max-w-3xl">
      <PageHeader title={title} />
      <Panel>
        <p className="text-muted-foreground">{note}</p>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/60 mt-4">Byggs i kommande fas-6-checkpoint</p>
      </Panel>
    </div>
  );
}
