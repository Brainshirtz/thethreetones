import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: '/band' });
  },
  head: () => ({
    meta: [
      { title: "Inloggen — Setlist" },
      { name: "description", content: "Log in of maak een account om met je band nummers te kiezen." },
      { property: "og:title", content: "Inloggen — Setlist" },
      { property: "og:description", content: "Log in bij Setlist." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (mode === "up") {
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: window.location.origin + "/band", data: { display_name: name } },
      });
      if (error) toast.error(error.message); else {
        toast.success("Account aangemaakt. Je aanmelding wacht op goedkeuring door de beheerder.");
        if (data.session) await navigate({ to: '/band' });
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.message.toLowerCase().includes("invalid login")) {
          toast.error("Onjuist e-mailadres of wachtwoord. Nog geen account? Klik onderaan op 'Maak er een'.");
        } else if (error.message.toLowerCase().includes("not confirmed")) {
          toast.error("Je e-mail is nog niet bevestigd. Klik op de link in de bevestigingsmail.");
        } else toast.error("Inloggen mislukt: " + error.message);
      } else await navigate({ to: '/band' });
    }
    setBusy(false);
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error("Google-inlog mislukt");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-border bg-card p-6">
        <h1 className="font-display text-4xl text-primary">{mode === "in" ? "Inloggen" : "Account maken"}</h1>
        {mode === 'up' && <p className="mt-3 text-sm text-muted-foreground">Nieuwe accounts krijgen pas toegang na goedkeuring door de beheerder.</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button type="button" variant={mode === "in" ? "default" : "outline"} onClick={() => { setMode("in"); setSent(false); }}>Inloggen</Button>
          <Button type="button" variant={mode === "up" ? "default" : "outline"} onClick={() => { setMode("up"); setSent(false); }}>Nieuw account</Button>
        </div>
        {sent ? (
          <p className="mt-4 text-sm text-muted-foreground">Check je e-mail en klik op de bevestigingslink om je account te activeren.</p>
        ) : (
          <>
            <form onSubmit={submit} className="mt-4 space-y-3" autoComplete="on">
              {mode === "up" && (
                <div><Label htmlFor="n">Naam</Label><Input id="n" name="name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} /></div>
              )}
              <div><Label htmlFor="e">E-mail</Label><Input id="e" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div><Label htmlFor="p">Wachtwoord</Label><Input id="p" name="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              <Button className="w-full" disabled={busy}>{mode === "in" ? "Inloggen" : "Account maken"}</Button>
            </form>
            <div className="my-4 text-center text-xs text-muted-foreground">of</div>
            <button type="button" onClick={google}
              className="flex h-10 w-full items-center justify-center gap-2.5 rounded-md border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F]">
              <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
              Continue with Google
            </button>
          </>
        )}
        <button className="mt-4 w-full text-sm text-muted-foreground underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setSent(false); }}>
          {mode === "in" ? "Nog geen account? Maak er een" : "Al een account? Log in"}
        </button>
      </div>
    </main>
  );
}
