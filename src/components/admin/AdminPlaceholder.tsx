export default function AdminPlaceholder({ title, note }: { title: string; note: string }) {
  return (
    <div>
      <h1 className="text-2xl font-black text-white mb-2">{title}</h1>
      <p className="text-muted-foreground">{note}</p>
      <p className="text-xs uppercase tracking-widest text-muted-foreground/60 mt-4">Byggs i kommande fas-6-checkpoint</p>
    </div>
  );
}
