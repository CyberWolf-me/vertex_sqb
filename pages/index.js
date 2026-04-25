import { useEffect } from "react";
import { useRouter } from "next/router";
import { getSession } from "../lib/auth";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const session = getSession();
    if (session) {
      router.replace("/dashboard");
      return;
    }
    router.replace("/login");
  }, [router]);

  return (
    <main className="splashPage">
      <section className="splashCard">
        <p className="kicker">GridPilot</p>
        <h1>Preparing your analytics workspace</h1>
        <p className="mutedText">Connecting data modules and report intelligence.</p>
        <div className="progressPulse" aria-hidden="true" />
      </section>
    </main>
  );
}
