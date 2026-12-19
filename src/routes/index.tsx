import { createFileRoute } from "@tanstack/react-router";
import { CourseApp } from "@/components/course-app";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Project MN Q2 — Learn Qiskit 2.6.3" },
      { name: "description", content: "A hands-on quantum computing field guide for first-year CSE students, with an interactive Qiskit circuit studio, lessons, migration tips, and quizzes." },
      { property: "og:title", content: "Project MN Q2 — Learn Qiskit 2.6.3" },
      { property: "og:description", content: "Small experiments. Real Qiskit. A clearer picture of what each qubit is doing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// IMPORTANT: Replace this placeholder. See ./README.md for routing conventions.
function Index() {
  return <CourseApp />;
}
