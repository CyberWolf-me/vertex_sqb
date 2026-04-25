import Link from "next/link";
import { motion } from "framer-motion";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { createUser, getSession, loginUser } from "../lib/auth";

const signupSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name."),
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(8, "Confirm your password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

const BENEFITS = [
  "Standardize reporting quality across departments",
  "Reduce manual narrative writing and formatting time",
  "Deliver consistent, branded summaries in minutes",
];

export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    const existingSession = getSession();
    if (existingSession) {
      router.replace("/dashboard");
    }
  }, [router]);

  async function handleSignup(values) {
    setError("");
    setLoading(true);
    try {
      createUser({ fullName: values.fullName, email: values.email, password: values.password });
      loginUser({ email: values.email, password: values.password });
      router.push("/dashboard");
    } catch (signupError) {
      setError(signupError.message);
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
        <h1>Build a report workspace your team can trust</h1>
        <p className="showcaseLead">
          Create your account to launch a repeatable analytics workflow from Excel ingestion to
          decision-ready narratives.
        </p>
        <ul className="showcaseList">
          {BENEFITS.map((benefit) => (
            <li key={benefit}>{benefit}</li>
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
          <h2>Create account</h2>
          <p className="mutedText">Set up your profile and start generating professional reports.</p>
        </div>

        <form className="authForm" onSubmit={handleSubmit(handleSignup)}>
          <label>
            Full name
            <input type="text" {...register("fullName")} placeholder="Jane Analyst" />
            {errors.fullName && <span className="fieldError">{errors.fullName.message}</span>}
          </label>
          <label>
            Work email
            <input type="email" {...register("email")} placeholder="analyst@company.com" />
            {errors.email && <span className="fieldError">{errors.email.message}</span>}
          </label>
          <label>
            Password
            <input type="password" {...register("password")} placeholder="Use 8+ characters" />
            {errors.password && <span className="fieldError">{errors.password.message}</span>}
          </label>
          <label>
            Confirm password
            <input
              type="password"
              {...register("confirmPassword")}
              placeholder="Re-enter your password"
            />
            {errors.confirmPassword && (
              <span className="fieldError">{errors.confirmPassword.message}</span>
            )}
          </label>

          {error && <p className="alert alertError">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create workspace"}
          </button>
        </form>

        <p className="authSwitch">
          Already registered? <Link href="/login">Sign in</Link>
        </p>
      </motion.section>
    </main>
  );
}
