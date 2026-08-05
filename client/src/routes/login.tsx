import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ArrowRight, Eye, EyeOff, Github, Loader2, Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BrandWordmark } from "@/components/app/brand-mark";
import { AuroraBackground } from "@/components/app/aurora-background";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/services/api";
import { useApp } from "@/context/app-context";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — DocQuery AI" },
      {
        name: "description",
        content:
          "Sign in to DocQuery AI and chat with your PDFs. Grounded answers with page-level citations from your own knowledge base.",
      },
      { property: "og:title", content: "Sign in — DocQuery AI" },
      {
        property: "og:description",
        content: "Chat with your documents. Grounded answers with page-level citations.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { loginUser } = useApp();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    
    setLoading(true);
    try {
      const data = await api.login(email, password);
      if (data.success) {
        // Calculate initials from name
        const initials = data.name
          .split(" ")
          .map((n) => n[0])
          .join("")
          .toUpperCase()
          .slice(0, 2);

        loginUser({
          user_id: data.user_id,
          name: data.name,
          email: data.email,
          initials,
          plan: "Pro",
          joinedAt: new Date().toISOString(),
        });
        toast.success("Welcome to DocQuery AI!");
        navigate({ to: "/workspace" });
      } else {
        toast.error("Authentication failed");
      }
    } catch (err: any) {
      console.error(err);
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Invalid email or password");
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
        <h1 className="mt-7 text-2xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Sign in to continue to your knowledge base.
        </p>

        <form className="mt-7 space-y-4" onSubmit={handleLogin}>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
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
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <button type="button" className="text-xs text-muted-foreground hover:text-foreground">
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={show ? "text" : "password"}
                placeholder="••••••••••"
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
            {loading ? "Signing in" : "Sign in"}
            {!loading && <ArrowRight className="size-4" />}
          </Button>
        </form>

        {/* <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or continue with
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
          New to DocQuery?{" "}
          <Link to="/signup" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </motion.div>
    </AuroraBackground>
  );
}

