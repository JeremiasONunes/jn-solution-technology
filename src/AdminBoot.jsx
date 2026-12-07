import { Suspense, lazy } from "react";

/*
 * O painel é um pedaço separado da aplicação: só é baixado quando a URL
 * começa com /admin. Quem acessa o site institucional não paga por ele
 * nem pelo roteador.
 */
const AdminEntry = lazy(() => import("./AdminEntry.jsx"));

function Booting() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas">
      <span className="sr-only">Carregando painel…</span>
      <span
        aria-hidden="true"
        className="size-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600"
      />
    </div>
  );
}

export default function AdminBoot() {
  return (
    <Suspense fallback={<Booting />}>
      <AdminEntry />
    </Suspense>
  );
}
