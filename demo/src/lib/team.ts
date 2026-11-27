export interface TeamMember {
  id: string;
  name: string;
  role: string;
}

export const TEAM_MEMBERS: TeamMember[] = [
  { id: "ava", name: "Ava Chen", role: "Design" },
  { id: "noah", name: "Noah Patel", role: "Engineering" },
  { id: "mia", name: "Mia Torres", role: "Product" },
  { id: "leo", name: "Leo Brooks", role: "QA" },
  { id: "sana", name: "Sana Iqbal", role: "Marketing" },
];

export const TEAM_NAMES = TEAM_MEMBERS.map((member) => member.name);

export const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Germany",
  "India",
  "Australia",
  "Singapore",
];

export const TICKET_CATEGORIES = ["Bug", "Feature request", "Question", "Billing"];

export function teamMemberName(id: string) {
  return TEAM_MEMBERS.find((member) => member.id === id)?.name ?? id;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
