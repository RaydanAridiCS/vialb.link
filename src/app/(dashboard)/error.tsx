"use client";

import { RouteError, type RouteErrorProps } from "@/components/route-error";

export default function DashboardError(props: RouteErrorProps) {
  return <RouteError {...props} home={{ href: "/dashboard", label: "Go to the overview" }} />;
}
