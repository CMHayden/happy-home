import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ShoppingListView } from "@/components/shopping-list-view";
import { getChoreTemplates } from "@/lib/chore-templates";
import { getRecipes } from "@/lib/recipes";
import {
  getShoppingListItems,
  getUpcomingMeals,
  syncShoppingListFromUpcomingMeals,
} from "@/lib/shopping-list";
import { getUsernames } from "@/lib/users";
import { getSession } from "@/lib/session";

export async function ShoppingPage() {
  const session = await getSession();
  if (!session) redirect("/");

  syncShoppingListFromUpcomingMeals();

  const [items, upcomingMeals, usernames, choreTemplates, recipes] =
    await Promise.all([
      Promise.resolve(getShoppingListItems()),
      Promise.resolve(getUpcomingMeals()),
      Promise.resolve(getUsernames()),
      Promise.resolve(getChoreTemplates()),
      Promise.resolve(getRecipes()),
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
          <ShoppingListView items={items} upcomingMeals={upcomingMeals} />
        </main>
      </div>
    </AppShell>
  );
}
