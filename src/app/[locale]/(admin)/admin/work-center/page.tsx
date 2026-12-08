import { listWorkCenterAction } from "@/actions/work-center";
import { getWorkCenterFilterOptions } from "@/data-access/work-center";
import { WorkCenterClient } from "@/components/admin/work-center/WorkCenterClient";
import { parseWorkCenterQuery } from "@/lib/admin/work-center";

export const dynamic = "force-dynamic";

export default async function WorkCenterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const query = parseWorkCenterQuery(params);

  const [result, options] = await Promise.all([
    listWorkCenterAction(query),
    getWorkCenterFilterOptions(),
  ]);

  return (
    <WorkCenterClient
      initial={result}
      query={query}
      services={options.services}
      staff={options.staff}
    />
  );
}
