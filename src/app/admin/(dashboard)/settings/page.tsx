import { requireRole } from '@/lib/admin/auth';
import { getCompanySettings, getInstallationSettings } from '@/lib/admin/settings';
import { CompanyForm, InstallationForm } from '@/components/admin/SettingsForms';
import PageHeader from '@/components/admin/ui/PageHeader';
import Panel from '@/components/admin/ui/Panel';

export const dynamic = 'force-dynamic';

export default async function AdminSettings() {
  await requireRole(['owner', 'admin']);
  const [company, installation] = await Promise.all([getCompanySettings(), getInstallationSettings()]);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Inställningar" subtitle="Företagsuppgifter, betalning och montering. Ändringar loggas och gäller direkt." />

      <Panel title="Företagsuppgifter" subtitle="Används på fakturor, i betalningsinstruktioner och produktionsplanering.">
        <CompanyForm initial={company} />
      </Panel>

      <Panel title="Montering" subtitle="Område och pris för montering som erbjuds i kassan.">
        <InstallationForm initial={installation} />
      </Panel>

      <Panel title="Övriga inställningar">
        <ul className="text-sm text-muted-foreground space-y-1.5 list-disc pl-5">
          <li>Moms, marginal, stålpris och tillägg — <strong className="text-foreground">Modeller &amp; priser</strong>.</li>
          <li>Fraktregler och rabattkoder — <strong className="text-foreground">Frakt &amp; rabatter</strong>.</li>
          <li>E-postmallar och avsändare — <strong className="text-foreground">E-post</strong>.</li>
          <li>Användare och roller — <strong className="text-foreground">Användare &amp; roller</strong>.</li>
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">Obs: butikens sidfot läser fortfarande statiska standardvärden — synk mot DB-inställningarna görs i ett senare steg.</p>
      </Panel>
    </div>
  );
}
