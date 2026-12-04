import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import WorkspaceProvider from "@/components/business/WorkspaceProvider";
import WorkspaceShell from "@/components/business/WorkspaceShell";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function BusinessLayout({ children, params }: { children: ReactNode; params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  if (!UUID.test(businessId)) notFound();
  return (
    <WorkspaceProvider businessId={businessId}>
      <WorkspaceShell>{children}</WorkspaceShell>
    </WorkspaceProvider>
  );
}
