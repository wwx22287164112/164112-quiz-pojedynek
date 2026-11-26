// /admin/logowanie: admin password form. proxy.ts sends here with ?next=<page the admin wanted>.
import AdminLoginForm from "@/components/AdminLoginForm";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  // only go back to admin pages; anything else (e.g. "//evil.example") falls back to the question list
  const target = typeof next === "string" && next.startsWith("/admin/") ? next : "/admin/pytania";
  return (
    <div className="row justify-content-center">
      <div className="col-sm-10 col-md-6 col-lg-4">
        <h1 className="h3 mb-3">Logowanie admina</h1>
        <AdminLoginForm next={target} />
      </div>
    </div>
  );
}
