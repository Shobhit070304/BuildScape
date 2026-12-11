import { fetchVerifiedShowcasesFromDb } from "@/lib/serverApi";
import { ShowcasesView } from "@/components/ShowcasesView";

export const revalidate = 120;

export default async function ShowcasesPage() {
  const initialShowcases = await fetchVerifiedShowcasesFromDb();
  return <ShowcasesView initialShowcases={initialShowcases} />;
}
