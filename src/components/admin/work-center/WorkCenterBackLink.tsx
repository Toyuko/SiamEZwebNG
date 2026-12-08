"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { recallWorkCenterQuery } from "@/components/admin/work-center/query-memory";

export function WorkCenterBackLink() {
  const [href, setHref] = useState("/admin/work-center");

  useEffect(() => {
    const query = recallWorkCenterQuery();
    setHref(query ? `/admin/work-center?${query}` : "/admin/work-center");
  }, []);

  return (
    <Button variant="ghost" size="icon" asChild>
      <Link href={href} aria-label="Back to Work Center">
        <ArrowLeft className="h-4 w-4" />
      </Link>
    </Button>
  );
}
