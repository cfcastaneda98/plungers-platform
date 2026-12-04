import { redirect } from "next/navigation";

// Overview is not built yet; send people to the first finished page.
export default async function BusinessHome({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  redirect(`/business/${businessId}/profile`);
}
