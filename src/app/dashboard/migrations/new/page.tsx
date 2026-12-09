import { redirect } from "next/navigation";

// Pindahan dibuat di SATU tempat: /dashboard/start (pengaturan lanjutan ada di langkah terakhirnya).
// URL lama tetap jalan: diarahkan ke sana, proyek ikut terbawa.
export default async function NewMigrationRedirect({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const project = (await searchParams).project;
  redirect(typeof project === "string" && /^[0-9a-f-]{36}$/i.test(project) ? `/dashboard/start?project=${project}` : "/dashboard/start");
}
