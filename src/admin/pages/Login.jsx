import { LogIn } from "lucide-react";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { LogoMark } from "../../components/Logo";
import { CheckboxField, Field, PasswordField } from "../components/ui/form";
import { Spinner } from "../components/ui/primitives";
import { useAuth } from "../auth/useAuth";
import { firebaseEnabled, missingFirebaseKeys } from "../services/firebase";
import { collectErrors, required, validateEmail } from "../lib/validation";

/** Sem as variáveis de ambiente não há login possível; o formulário seria uma promessa falsa. */
function SemConfiguracao() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-5 py-12">
      <div className="w-full max-w-[28rem] rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <p className="font-semibold">O painel não está conectado ao servidor</p>
        <p className="mt-2 leading-relaxed">
          Faltam as variáveis de ambiente do Firebase:{" "}
          <span className="font-mono">{missingFirebaseKeys.join(", ")}</span>. Preencha o arquivo{" "}
          <span className="font-mono">.env</span> conforme o <span className="font-mono">.env.example</span>{" "}
          e reinicie o servidor. Na Vercel, elas ficam em Settings &gt; Environment Variables.
        </p>
      </div>
    </div>
  );
}

export default function Login() {
  const { user, loading: sessionLoading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  /* Marcado por padrão: é o que o SDK já fazia antes de existir a opção, então
     ganhar a caixa não muda o comportamento de quem já usa o painel. */
  const [form, setForm] = useState({ email: "", password: "", lembrar: true });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!firebaseEnabled) return <SemConfiguracao />;
  if (sessionLoading) return null;
  if (user) return <Navigate to={location.state?.from?.pathname ?? "/admin"} replace />;

  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    setFailure("");

    const found = collectErrors({
      email: validateEmail(form.email),
      password: required(form.password, "A senha"),
    });
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      await login(form.email, form.password, form.lembrar);
      navigate(location.state?.from?.pathname ?? "/admin", { replace: true });
    } catch (error) {
      setFailure(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-canvas px-5 py-12">
      <div className="absolute inset-0 -z-10 bg-grid" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-32 left-1/2 -z-10 size-[34rem] -translate-x-1/2 rounded-full bg-linear-to-tr from-sky-200/70 to-indigo-100/60 blur-[90px]"
        aria-hidden="true"
      />

      <div className="w-full max-w-[25rem]">
        <div className="mb-7 flex flex-col items-center text-center">
          <LogoMark className="size-12 object-contain" />
          <h1 className="mt-4 font-display text-2xl font-bold tracking-[-0.01em] text-slate-900">
            Painel administrativo
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">Acesse para gerenciar clientes, serviços e ordens.</p>
        </div>

        <form
          onSubmit={onSubmit}
          noValidate
          className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-xl"
        >
          {failure && (
            <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {failure}
            </p>
          )}

          <Field
            label="E-mail"
            type="email"
            autoComplete="username"
            placeholder="voce@jnunestech.com.br"
            value={form.email}
            onChange={set("email")}
            error={errors.email}
            required
          />

          <PasswordField
            className="mt-4"
            label="Senha"
            autoComplete="current-password"
            placeholder="••••••••"
            value={form.password}
            onChange={set("password")}
            error={errors.password}
            required
          />

          <CheckboxField
            className="mt-4"
            label="Continuar conectado"
            hint="Desmarque em computador emprestado: a sessão termina ao fechar o navegador."
            checked={form.lembrar}
            onChange={(event) => setForm((f) => ({ ...f, lembrar: event.target.checked }))}
          />

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {submitting ? <Spinner className="size-5 border-white/40 border-t-white" /> : <LogIn className="size-[18px]" aria-hidden="true" />}
            {submitting ? "Entrando…" : "Entrar"}
          </button>
        </form>


      </div>
    </div>
  );
}
