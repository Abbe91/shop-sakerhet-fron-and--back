import { listMedia } from '@/lib/admin/media';
import MediaLibrary from '@/components/admin/MediaLibrary';
import PageHeader from '@/components/admin/ui/PageHeader';
import Panel from '@/components/admin/ui/Panel';

export const dynamic = 'force-dynamic';

export default async function AdminContent() {
  const media = await listMedia();

  return (
    <div className="max-w-5xl">
      <PageHeader title="Innehåll & media" subtitle="Mediabibliotek för modellbilder och uppladdningar. Textsidor (FAQ, juridik) hanteras separat." />

      <MediaLibrary items={media} />

      <div className="mt-6">
        <Panel title="Textsidor">
          <p className="text-sm text-muted-foreground">FAQ, köpvillkor, integritetspolicy och övriga textsidor redigeras i ett kommande steg (content_pages finns i databasen).</p>
        </Panel>
      </div>
    </div>
  );
}
