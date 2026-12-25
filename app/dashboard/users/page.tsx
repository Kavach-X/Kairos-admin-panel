import { redirect } from "next/navigation";

// The team list lives at /dashboard/team (the name in the sidebar). Old links keep working.
export default function MovedToTeam() {
  redirect("/dashboard/team");
}
