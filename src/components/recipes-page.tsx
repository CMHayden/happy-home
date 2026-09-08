import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { RecipesView } from "@/components/recipes-view";
import { getChoreTemplates } from "@/lib/chore-templates";
import { getRecipes } from "@/lib/recipes";
import { getUsernames } from "@/lib/users";
import { getSession } from "@/lib/session";

export async function RecipesPage() {
  const session = await getSession();
  if (!session) redirect("/");

  const [recipes, usernames, choreTemplates] = await Promise.all([
    Promise.resolve(getRecipes()),
    Promise.resolve(getUsernames()),
    Promise.resolve(getChoreTemplates()),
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
          <RecipesView recipes={recipes} />
        </main>
      </div>
    </AppShell>
  );
}
