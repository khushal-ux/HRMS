export default function ComingSoonPage({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">This module is not built yet. It will use the same per-employee data layer as Leave, Expenses and Attendance.</p>
    </div>
  );
}
