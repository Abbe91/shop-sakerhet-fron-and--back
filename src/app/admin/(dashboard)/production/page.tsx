import AdminPlaceholder from '@/components/admin/AdminPlaceholder';
export const dynamic = 'force-dynamic';
export default function Page() {
  return <AdminPlaceholder title="Produktion" note="Kanban efter status (betald → i produktion → klar för leverans → skickad) med deadlines, samt export för Börjessons Plåt." />;
}
