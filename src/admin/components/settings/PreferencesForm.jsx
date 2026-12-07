import { useState } from "react";
import { attendanceTypes, paymentMethods } from "../../models";
import { defaultPreferences, saveSettings } from "../../services/settings";
import { Card, CardHeader } from "../ui/primitives";
import { CheckboxField, SelectField } from "../ui/form";
import { useToast } from "../ui/toastContext";

/**
 * Preferências do painel.
 *
 * Cada opção aqui muda de verdade o comportamento de uma tela — não há
 * interruptor decorativo. Salva na hora: são poucas escolhas e um botão
 * "salvar" para dois campos só adicionaria um passo.
 */
export default function PreferencesForm({ preferences }) {
  const toast = useToast();
  const [values, setValues] = useState(() => ({ ...defaultPreferences, ...preferences }));
  const [saving, setSaving] = useState(false);

  async function change(patch) {
    const next = { ...values, ...patch };
    setValues(next);
    setSaving(true);
    try {
      await saveSettings({ preferences: next });
      toast.success("Preferência salva.");
    } catch (failure) {
      // Volta ao valor anterior: o controle não pode mostrar algo que não gravou.
      setValues(values);
      toast.error(failure?.message ?? String(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Preferências do painel" description="Valem para este navegador." />
      <div className="grid gap-5 px-5 py-5 sm:grid-cols-2">
        <SelectField
          label="Tipo de atendimento padrão"
          value={values.defaultAttendance}
          disabled={saving}
          onChange={(event) => change({ defaultAttendance: event.target.value })}
          hint="Já vem selecionado ao abrir uma nova ordem de serviço."
        >
          {attendanceTypes.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Forma de pagamento padrão"
          value={values.defaultPaymentMethod}
          disabled={saving}
          onChange={(event) => change({ defaultPaymentMethod: event.target.value })}
          hint="Já vem selecionada ao registrar um lançamento no caixa."
        >
          {paymentMethods.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>

        <div className="self-center">
          <CheckboxField
            label="Mostrar aniversariantes no dashboard"
            checked={values.showBirthdays}
            disabled={saving}
            onChange={(event) => change({ showBirthdays: event.target.checked })}
            hint="A faixa só aparece quando há aniversariantes no mês."
          />
        </div>
      </div>
    </Card>
  );
}
