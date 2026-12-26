import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/** How it works, schools and pricing blocks on the Teacher Support overview tab. */
export async function TeacherSupportSections() {
  const t = await getTranslations("teacherSupportPage");
  const steps = t.raw("processSteps") as Array<{ title: string; description: string }>;

  return (
    <div className="space-y-10 border-t border-gray-200 pt-10 dark:border-gray-700">
      <section>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("howItWorksTitle")}</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-2">
          {steps.map((step, i) => (
            <li key={step.title} className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-siam-blue text-base font-semibold text-white"
              >
                {i + 1}
              </span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">{step.title}</span>
            </li>
          ))}
        </ol>
      </section>

      <Card className="border-0 bg-gray-50 shadow-sm dark:bg-gray-800/50">
        <CardContent className="p-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("schoolsTitle")}</h2>
          <p className="mt-2 text-base text-gray-700 dark:text-gray-300">{t("schoolsBody")}</p>
          <Button asChild className="mt-4 bg-siam-blue hover:bg-siam-blue-light" size="lg">
            <Link href="/contact">{t("schoolsCta")}</Link>
          </Button>
        </CardContent>
      </Card>

      <section>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("pricingTitle")}</h2>
        <p className="mt-2 text-base text-gray-700 dark:text-gray-300">{t("pricingBody")}</p>
      </section>
    </div>
  );
}
