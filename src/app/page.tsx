import { LoginForm } from "@/components/login-form";
import { LoginHero } from "@/components/login-hero";
import { HomeDashboard } from "@/components/home-dashboard";
import { getSession } from "@/lib/session";

export default async function Home() {
  const session = await getSession();

  if (session) {
    return <HomeDashboard username={session.username} />;
  }

  return (
    <main className="relative min-h-dvh bg-background px-5 py-10 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(216,180,254,0.35),transparent_35%),radial-gradient(circle_at_90%_15%,rgba(248,238,134,0.4),transparent_28%),radial-gradient(circle_at_70%_90%,rgba(200,233,189,0.35),transparent_30%)]"
      />

      <div className="relative mx-auto flex w-full max-w-md flex-col gap-8">
        <LoginHero />
        <LoginForm />
      </div>
    </main>
  );
}
