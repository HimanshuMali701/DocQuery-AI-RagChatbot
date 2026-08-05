import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    const storedUser = typeof window !== "undefined" ? localStorage.getItem("docquery-user") : null;
    if (storedUser) {
      throw redirect({ to: "/workspace" });
    } else {
      throw redirect({ to: "/login" });
    }
  },
});
