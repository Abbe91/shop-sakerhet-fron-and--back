import type { Metadata } from 'next';
import Configurator from '@/components/configurator/Configurator';
import { getConfiguratorData } from '@/lib/models/queries';

export const metadata: Metadata = {
  title: 'Konfigurator',
  description: 'Konfigurera ditt måttbeställda fönstergaller: modell, mått, godstjocklek, öppningsbart och lås. Se priset direkt.',
};

export const dynamic = 'force-dynamic';

export default async function KonfiguratorPage({
  searchParams,
}: {
  searchParams: { modell?: string };
}) {
  const data = await getConfiguratorData();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-black text-white mb-2">Konfigurera ditt galler</h1>
        <p className="text-muted-foreground max-w-2xl">
          Varje galler tillverkas efter dina mått. Välj modell, ange bredd och höjd, godstjocklek och
          tillval — priset uppdateras direkt.
        </p>
      </div>

      {data.models.length === 0 ? (
        <p className="text-muted-foreground">Inga konfigurerbara modeller tillgängliga just nu.</p>
      ) : (
        <Configurator data={data} initialModel={searchParams.modell} />
      )}
    </div>
  );
}
