import { requirePageUser } from "@/lib/auth";
import { Unit } from "@/models";
import { PageHeader } from "@/components/ui";
import { SURVEY_PERTANYAAN } from "@/lib/klasifikasi";
import { SurveyTemplateForm } from "./SurveyTemplateForm";

export const metadata = { title: "Pengaturan" };

export default async function PengaturanPage() {
  const u = await requirePageUser(["admin"]);
  const unit = await Unit.findById(u.unitId).lean();
  const now = unit?.surveyPertanyaan ?? [];
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Pengaturan" subtitle={unit?.nama} />
      <div className="max-w-3xl"><SurveyTemplateForm bawaan={SURVEY_PERTANYAAN.map((q) => q.label)} awal={SURVEY_PERTANYAAN.map((_, i) => now[i] ?? "")} /></div>
    </div>
  );
}
