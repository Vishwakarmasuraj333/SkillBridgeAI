/**
 * Canonical role skill benchmarks shared across Skill Assessment and Career Analytics.
 */
export const ROLE_SKILL_BENCHMARKS: Record<string, readonly string[]> = {
  "Full Stack Software Developer": [
    "TypeScript",
    "React",
    "Next.js",
    "Node.js",
    "SQL",
    "Prisma",
    "REST APIs",
    "Git",
    "Docker",
    "Automated Testing",
  ],
  "Backend & API Engineer": [
    "Python",
    "Node.js",
    "SQL",
    "PostgreSQL",
    "MySQL",
    "Docker",
    "CI/CD",
    "Authentication",
    "Unit Testing",
    "System Design",
  ],
  "ML / Data Science Engineer": [
    "Python",
    "Pandas",
    "NumPy",
    "Scikit-learn",
    "SQL",
    "FastAPI",
    "Model Evaluation",
    "Feature Engineering",
    "Git",
    "Docker",
  ],
  "Frontend React Engineer": [
    "TypeScript",
    "React",
    "Next.js",
    "Tailwind CSS",
    "Accessibility",
    "HTML5",
    "CSS3",
    "State Management",
    "Testing",
    "Git",
  ],
};

export const AVAILABLE_BENCHMARK_ROLES = Object.keys(ROLE_SKILL_BENCHMARKS);

export function getBenchmarkSkillsForRole(role: string): readonly string[] {
  return (
    ROLE_SKILL_BENCHMARKS[role] ||
    ROLE_SKILL_BENCHMARKS["Full Stack Software Developer"]
  );
}
