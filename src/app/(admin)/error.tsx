"use client";

import { RouteError, type RouteErrorProps } from "@/components/route-error";

export default function AdminError(props: RouteErrorProps) {
  return <RouteError {...props} home={{ href: "/admin", label: "Go to the instance page" }} />;
}
