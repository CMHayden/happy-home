import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ProfileView } from "@/components/profile-view";
import { getChoreTemplates } from "@/lib/chore-templates";
import { getWeekdayTaskCounts } from "@/lib/chores";
import { getUserXpProgress } from "@/lib/progress";
import { getRecipes } from "@/lib/recipes";
import { getSession } from "@/lib/session";
import { getUserByUsername, getUsernames } from "@/lib/users";

export async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect("/");

  const [progress, usernames, choreTemplates, recipes, user, weekdayTasks] =
    await Promise.all([
      Promise.resolve(getUserXpProgress(session.username)),
      Promise.resolve(getUsernames()),
      Promise.resolve(getChoreTemplates()),
      Promise.resolve(getRecipes()),
      Promise.resolve(getUserByUsername(session.username)),
      Promise.resolve(getWeekdayTaskCounts(session.username)),
    ]);

  return (
    <AppShell
      usernames={usernames}
      currentUsername={session.username}
      choreTemplates={choreTemplates}
      recipes={recipes}
    >
      <div className="min-h-dvh bg-background">
        <main className="mx-auto flex w-full max-w-md flex-col px-5 pb-28 pt-6">
          <ProfileView
            username={session.username}
            discordId={user?.discordId ?? null}
            progress={progress}
            weekdayTasks={weekdayTasks}
          />
        </main>
      </div>
    </AppShell>
  );
}
