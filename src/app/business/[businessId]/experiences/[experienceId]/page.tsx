import { notFound } from "next/navigation";
import ExperienceEditorClient from "../ExperienceEditorClient";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditExperiencePage({ params }: { params: Promise<{ experienceId: string }> }) {
  const { experienceId } = await params;
  if (!UUID.test(experienceId)) notFound();
  return <ExperienceEditorClient experienceId={experienceId} />;
}
