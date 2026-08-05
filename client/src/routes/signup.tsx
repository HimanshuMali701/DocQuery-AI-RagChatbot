import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ArrowRight, Eye, EyeOff, Github, Loader2, Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AuroraBackground } from "@/components/app/aurora-background";
import { BrandWordmark } from "@/components/app/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/services/api";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create your account — DocQuery AI" },
      {
        name: "description",
        content:
          "Create a DocQuery AI account to upload PDFs, build a vector knowledge base and chat with cited answers.",
      },
      { property: "og:title", content: "Create your account — DocQuery AI" },
      {
        property: "og:description",
        content: "Upload PDFs, build a knowledge base, and chat with cited answers.",
      },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) return;

    setLoading(true);
    try {
      const data = await api.signup(name, email, password);
      if (data.success) {
        toast.success("Account created successfully!", {
          description: "Please log in with your credentials.",
        });
        navigate({ to: "/" });
      }
    } catch (err: any) {
      console.error(err);
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to create account. Email might already be in use.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuroraBackground>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="glass w-full max-w-[420px] rounded-3xl p-8"
        style={{ boxShadow: "var(--shadow-glow)" }}
      >
        <BrandWordmark />
        <h1 className="mt-7 text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Start chatting with your documents in under a minute.
        </p>

        <form className="mt-7 space-y-4" onSubmit={handleSignup}>
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              placeholder="Aarav Mehta"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={show ? "text" : "password"}
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            {loading ? "Creating account…" : "Create account"}
            {!loading && <ArrowRight className="size-4" />}
          </Button>
        </form>

        {/* <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or sign up with
          <span className="h-px flex-1 bg-border" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" type="button">
            <Github className="size-4" /> GitHub
          </Button>
          <Button variant="outline" type="button">
            <Mail className="size-4" /> Google
          </Button>
        </div> */}

        <p className="mt-7 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>
    </AuroraBackground>
  );
}

