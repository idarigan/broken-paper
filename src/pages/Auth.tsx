import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button, Card, Input, useToast } from "dara-ui";
import { api } from "../lib/api";
import { useStore } from "../lib/store";

const Auth = ({ mode }: { mode: "login" | "register" }) => {
  const [form, setForm] = useState({ name: "", username: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const { refreshUser, site } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const isRegister = mode === "register";
  const closed = isRegister && site && !site.settings.allowRegistration;

  const field = (key: keyof typeof form) => ({
    fullWidth: true,
    required: true,
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [key]: event.target.value }),
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api(`/auth/${mode}`, "POST", form);
      await refreshUser();
      navigate("/account");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="narrow" style={{ maxWidth: 440 }}>
      <Card padding="lg">
        <form className="stack" onSubmit={submit}>
          <h1>{isRegister ? "Join the paper" : "Welcome back"}</h1>
          {isRegister && (
            <>
              <Input label="Full name" autoComplete="name" {...field("name")} />
              <Input label="Username" autoComplete="username" {...field("username")} />
            </>
          )}
          <Input label="Email" type="email" autoComplete="email" {...field("email")} />
          <Input
            label="Password"
            type="password"
            minLength={isRegister ? 8 : undefined}
            autoComplete={isRegister ? "new-password" : "current-password"}
            {...field("password")}
          />
          <Button type="submit" loading={busy} disabled={!!closed}>
            {closed ? "Sign up is closed" : isRegister ? "Create account" : "Sign in"}
          </Button>
          <p className="muted">
            {isRegister ? "Already have an account? " : "New here? "}
            <Link to={isRegister ? "/login" : "/register"}>
              <u>{isRegister ? "Sign in" : "Create an account"}</u>
            </Link>
          </p>
        </form>
      </Card>
    </div>
  );
};

export default Auth;
