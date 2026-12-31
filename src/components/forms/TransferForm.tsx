import { useState } from 'react';
import { ArrowLeftRight, CircleAlert } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import formStyles from '../ui/Form.module.css';
import { useAppData } from '../../context/AppDataContext';
import type { Transaction } from '../../types';
import { todayISO } from '../../utils/dates';
import { isLiability, roundMoney } from '../../utils/accounts';
import { formatMoney } from '../../utils/currency';
import { previewTransfer } from '../../utils/transfers';

export default function TransferForm({
  onClose,
  existing,
}: {
  onClose: () => void;
  /** Cualquiera de las dos patas (salida o entrada) de la transferencia a editar. */
  existing?: Transaction;
}) {
  const { data, addTransfer, updateTransfer, deleteTransaction } = useAppData();

  const legs = existing ? data.transactions.filter((t) => t.transferId === existing.transferId) : [];
  const salidaExistente = legs.find((t) => t.tipo === 'gasto');
  const entradaExistente = legs.find((t) => t.tipo === 'ingreso');

  const [monto, setMonto] = useState(existing ? String(existing.monto) : '');
  const [fecha, setFecha] = useState(existing?.fecha ?? todayISO());
  const [origenBankId, setOrigenBankId] = useState(salidaExistente?.bankId ?? data.banks[0]?.id ?? '');
  const [destinoBankId, setDestinoBankId] = useState(
    entradaExistente?.bankId ?? data.banks.find((b) => b.id !== data.banks[0]?.id)?.id ?? ''
  );
  const [nota, setNota] = useState(existing?.nota ?? '');
  const [error, setError] = useState('');

  const currency = data.settings.moneda;
  const montoActual = roundMoney(parseFloat(monto) || 0);
  const origen = data.banks.find((b) => b.id === origenBankId);
  const destino = data.banks.find((b) => b.id === destinoBankId);
  const preview =
    origen && destino && origen.id !== destino.id && montoActual > 0
      ? previewTransfer(
          origen,
          destino,
          montoActual,
          existing ? data.transactions.filter((t) => t.transferId !== existing.transferId) : data.transactions
        )
      : null;
  // Las cuentas de deuda se muestran como en Bancos: "debés 300" en vez de "-300"
  const saldoTexto = (saldo: number) => (saldo < 0 ? `debés ${formatMoney(-saldo, currency)}` : formatMoney(saldo, currency));

  const invertir = () => {
    setOrigenBankId(destinoBankId);
    setDestinoBankId(origenBankId);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const montoNum = roundMoney(parseFloat(monto));
    if (!montoNum || montoNum <= 0) {
      setError('Ingresá un monto válido mayor a cero.');
      return;
    }
    if (!origenBankId || !destinoBankId) {
      setError('Seleccioná las dos cuentas.');
      return;
    }
    if (origenBankId === destinoBankId) {
      setError('La cuenta de origen y destino deben ser distintas.');
      return;
    }
    const input = { fecha, origenBankId, destinoBankId, monto: montoNum, nota: nota.trim() };
    if (existing?.transferId) updateTransfer(existing.transferId, input);
    else addTransfer(input);
    onClose();
  };

  return (
    <Modal title={existing ? 'Editar transferencia' : 'Transferencia entre cuentas'} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className={formStyles.row}>
          <div className={formStyles.field}>
            <label className={formStyles.label}>Monto</label>
            <input
              className={`${formStyles.input} ${formStyles.amountInput}`}
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              autoFocus
            />
          </div>
          <div className={formStyles.field}>
            <label className={formStyles.label}>Fecha</label>
            <input
              className={formStyles.input}
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
        </div>

        <div className={formStyles.row}>
          <div className={formStyles.field}>
            <label className={formStyles.label}>Cuenta de origen</label>
            <select className={formStyles.select} value={origenBankId} onChange={(e) => setOrigenBankId(e.target.value)}>
              {data.banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className={formStyles.field}>
            <label className={formStyles.label}>Cuenta de destino</label>
            <select className={formStyles.select} value={destinoBankId} onChange={(e) => setDestinoBankId(e.target.value)}>
              {data.banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {preview && origen && destino && (
          <div className={formStyles.field} aria-live="polite">
            <span className={formStyles.label}>Saldos resultantes</span>
            <div style={{ fontSize: 13, display: 'grid', gap: 4 }}>
              <div>
                <strong>{origen.nombre}</strong>: {saldoTexto(preview.origenAntes)} → {saldoTexto(preview.origenDespues)}
              </div>
              <div>
                <strong>{destino.nombre}</strong>: {saldoTexto(preview.destinoAntes)} → {saldoTexto(preview.destinoDespues)}
              </div>
            </div>
            {preview.aumentaDeuda && (
              <div
                style={{
                  background: 'var(--brick-soft)',
                  color: 'var(--brick)',
                  borderRadius: 12,
                  padding: 12,
                  fontSize: 13,
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', gap: 8 }}>
                  <CircleAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    <strong>Esto aumenta tu deuda en {origen.nombre}.</strong> Es correcto solo si recibís un préstamo
                    nuevo. Para pagar, {origen.nombre} tiene que ser la cuenta de destino.
                    {isLiability(origen) && origen.saldoInicial < 0 &&
                      ' Si es el mismo préstamo que ya cargaste al crear la cuenta, poné su deuda en 0 antes de transferir para no contarlo dos veces.'}
                  </span>
                </div>
                <Button type="button" variant="secondary" size="small" icon={<ArrowLeftRight size={14} />} onClick={invertir}>
                  Registrar como pago de deuda
                </Button>
              </div>
            )}
          </div>
        )}

        <div className={formStyles.field}>
          <label className={formStyles.label}>Nota (opcional)</label>
          <input
            className={formStyles.input}
            type="text"
            placeholder="Detalle adicional"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
        </div>

        {error && <div className={formStyles.error}>{error}</div>}

        <div className={formStyles.actions}>
          {existing && (
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                deleteTransaction(existing.id);
                onClose();
              }}
            >
              Eliminar
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            key={preview?.aumentaDeuda ? 'aumenta-deuda' : 'normal'}
            type="submit"
            variant="primary"
            confirmText={preview?.aumentaDeuda ? 'Sí, aumentar mi deuda' : undefined}
          >
            {existing ? 'Guardar cambios' : 'Transferir'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
