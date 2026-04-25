import Link from "next/link";
import { motion } from "framer-motion";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { getSession, loginUser } from "../lib/auth";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

const SHOWCASE_POINTS = [
  "Automated semantic mapping for columns and values",
  "AI narratives optimized for executive and technical stakeholders",
  "Exportable reports ready for compliance and client communication",
];

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    const existingSession = getSession();
    if (existingSession) {
      router.replace("/dashboard");
    }
  }, [router]);

  async function handleLogin(values) {
    setError("");
    setLoading(true);
    try {
      loginUser(values);
      router.push("/dashboard");
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="authLayout">
      <motion.section
        className="authShowcase"
        initial={{ opacity: 0, x: -18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35 }}
      >
        <p className="kicker">GridPilot Platform</p>
        <h1>Reporting intelligence for teams that move fast</h1>
        <p className="showcaseLead">
          Turn operational spreadsheets into board-ready storylines with accurate metrics,
          auto-generated insights, and polished PDF deliverables.
        </p>
        <div className="showcaseStats">
          <article>
            <span>3-step flow</span>
            <strong>Upload, Analyze, Deliver</strong>
          </article>
          <article>
            <span>Output quality</span>
            <strong>Executive-grade summaries</strong>
          </article>
        </div>
        <ul className="showcaseList">
          {SHOWCASE_POINTS.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </motion.section>

      <motion.section
        className="authPanel"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, delay: 0.08 }}
      >
        <div className="authPanelHeader">
          <h2>Sign in</h2>
          <p className="mutedText">Access your pipelines and continue your last reporting run.</p>
        </div>

        <form className="authForm" onSubmit={handleSubmit(handleLogin)}>
          <label>
            Work email
            <input type="email" {...register("email")} placeholder="analyst@company.com" />
            {errors.email && <span className="fieldError">{errors.email.message}</span>}
          </label>
          <label>
            Password
            <input type="password" {...register("password")} placeholder="Enter your password" />
            {errors.password && <span className="fieldError">{errors.password.message}</span>}
          </label>

          {error && <p className="alert alertError">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in to workspace"}
          </button>
        </form>

        <p className="authSwitch">
          Need an account? <Link href="/signup">Create one</Link>
        </p>
      </motion.section>
    </main>
  );
}
