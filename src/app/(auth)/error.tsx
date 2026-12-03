"use client";

import { RouteError, type RouteErrorProps } from "@/components/route-error";

export default function AuthError(props: RouteErrorProps) {
  return <RouteError {...props} home={{ href: "/", label: "Back home" }} />;
}
