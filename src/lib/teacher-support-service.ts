import type { getTranslations } from "next-intl/server";
import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  FileCheck,
  GraduationCap,
  Pencil,
  Plane,
  type LucideIcon,
} from "lucide-react";
import type { ServiceDetailContent } from "@/lib/driver-license-service";

const iconMap: Record<string, LucideIcon> = {
  "file-check": FileCheck,
  "graduation-cap": GraduationCap,
  "badge-check": BadgeCheck,
  plane: Plane,
  "book-open": BookOpen,
  pencil: Pencil,
  briefcase: Briefcase,
};

type TeacherSupportTranslator = Awaited<ReturnType<typeof getTranslations<"teacherSupportPage">>>;

export function buildTeacherSupportServiceContent(t: TeacherSupportTranslator): ServiceDetailContent {
  const features = t.raw("features") as Array<{ icon: string; title: string; description: string }>;

  return {
    subtitle: t("subtitle"),
    overview: t("overview"),
    features: features.map((f) => ({
      icon: iconMap[f.icon] ?? FileCheck,
      title: f.title,
      description: f.description,
    })),
    requirements: t.raw("requirements") as string[],
    processSteps: t.raw("processSteps") as Array<{ title: string; description: string }>,
    // The second documents column ("thaiPartner") is the hiring school on this page.
    documents: {
      foreigner: t.raw("documentsForeigner") as string[],
      thaiPartner: t.raw("documentsSchool") as string[],
    },
    processingTime: t("processingTime"),
  };
}
