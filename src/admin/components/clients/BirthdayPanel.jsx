import { Cake, ChevronDown, MessageCircle } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { formatMonthName } from "../../lib/format";
import { birthdaysInMonth } from "../../services/clients";
import { Badge, Card } from "../ui/primitives";

/**
 * Aniversariantes do mês corrente.
 *
 * Recolhido por padrão para não empurrar a listagem para baixo, e aberto
 * automaticamente quando há aniversário no próprio dia.
 */
export default function BirthdayPanel({ clients, onMessage }) {
  const people = useMemo(() => birthdaysInMonth(clients), [clients]);
  const month = formatMonthName();
  const todayCount = people.filter((person) => person.isToday).length;

  return (
    <Card>
      <details open={todayCount > 0} className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
            <Cake className="size-[18px]" aria-hidden="true" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[15px] font-bold text-slate-900">
              Aniversariantes de {month}
            </span>
            <span className="block text-sm text-slate-600">
              {people.length === 0
                ? "Nenhum cliente neste mês"
                : `${people.length} ${people.length === 1 ? "cliente" : "clientes"}`}
              {todayCount > 0 && ` · ${todayCount} ${todayCount === 1 ? "é hoje" : "são hoje"}`}
            </span>
          </span>
          {todayCount > 0 && <Badge tone="warning">Hoje</Badge>}
          <ChevronDown
            className="size-5 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        {people.length === 0 ? (
          <p className="border-t border-slate-200/80 px-5 py-5 text-sm text-slate-600">
            Nenhum cliente cadastrado faz aniversário em {month}. A lista usa a data de nascimento
            do cadastro, então clientes sem essa data não aparecem aqui.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200/70 border-t border-slate-200/80">
            {people.map((person) => (
              <li
                key={person.id}
                className={`flex flex-wrap items-center gap-3 px-5 py-3 ${person.isToday ? "bg-amber-50/50" : ""}`}
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold tabular-nums ${
                    person.isToday
                      ? "bg-amber-100 text-amber-800"
                      : person.alreadyPassed
                        ? "bg-slate-100 text-slate-500"
                        : "bg-blue-50 text-blue-700"
                  }`}
                  aria-hidden="true"
                >
                  {String(person.birthDay).padStart(2, "0")}
                </span>

                <div className="min-w-0 flex-1">
                  <Link
                    to={`/admin/clientes/${person.id}`}
                    className="block truncate font-semibold text-slate-900 hover:text-blue-700"
                  >
                    {person.name}
                  </Link>
                  <p className="truncate text-xs text-slate-500">
                    Dia {person.birthDay} de {month}
                    {person.turningAge !== null && ` · completa ${person.turningAge} anos`}
                  </p>
                </div>

                {person.status === "inativo" && <Badge>Inativo</Badge>}

                <button
                  type="button"
                  onClick={() => onMessage(person)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Parabenizar
                </button>
              </li>
            ))}
          </ul>
        )}
      </details>
    </Card>
  );
}
