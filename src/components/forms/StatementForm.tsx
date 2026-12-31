import { useState } from 'react';
import { FileText } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import formStyles from '../ui/Form.module.css';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { addMonths, formatDateShort, monthKey, todayISO } from '../../utils/dates';
import { lastCut } from '../../utils/cuts';
import { buildStatement } from '../../utils/statement';
import { createStatementPdf } from '../../utils/statementPdf';
import { toast } from '../../utils/toast';

type Period = 'mes' | 'mesPasado' | 'corte' | 'fechas';

function lastDayOfMonth(mKey: string): string {
  const [y, m] = mKey.split('-').map(Number);
  return `${mKey}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
}

function nextDay(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export default function StatementForm({ onClose }: { onClose: () => void }) {
  const { data } = useAppData();
  const { user } = useAuth();
  const hoy = todayISO();
  const mes = monthKey(hoy);
  const corte = lastCut(data.cuts ?? []);
  const desdeCorte = corte ? nextDay(corte.fecha) : null;

  const [soloHoy, setSoloHoy] = useState(true);
  const [bankId, setBankId] = useState('');
  const [period, setPeriod] = useState<Period>('mes');
  const [desde, setDesde] = useState(`${mes}-01`);
  const [hasta, setHasta] = useState(hoy);
  const [detalle, setDetalle] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const range = (): { desde: string; hasta: string } => {
    if (soloHoy) return { desde: hoy, hasta: hoy };
    if (period === 'mesPasado') {
      const prev = addMonths(mes, -1);
      return { desde: `${prev}-01`, hasta: lastDayOfMonth(prev) };
    }
    if (period === 'corte' && desdeCorte) return { desde: desdeCorte, hasta: hoy };
    if (period === 'fechas') return { desde, hasta };
    return { desde: `${mes}-01`, hasta: hoy };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = range();
    if (!r.desde || !r.hasta) return setError('Elegí las dos fechas.');
    if (r.desde > r.hasta) return setError('La fecha inicial no puede ser posterior a la final.');
    if (r.desde > hoy) return setError('El período todavía no empezó.');
    setError('');
    setBusy(true);
    try {
      const statement = buildStatement({
        data,
        bankIds: bankId ? [bankId] : data.banks.map((b) => b.id),
        ...r,
        hoy,
      });
      const doc = await createStatementPdf(statement, {
        currency: data.settings.moneda,
        titular: user?.displayName || user?.email || '',
        detalle,
        soloHoy,
      });
      doc.save(soloHoy ? `situacion-de-cuentas-${hoy}.pdf` : `estado-de-cuenta-${statement.desde}-a-${statement.hasta}.pdf`);
      toast('PDF generado', 'success');
      onClose();
    } catch (err) {
      console.error(err);
      const detalleError = err instanceof Error ? err.message : String(err);
      setError(`No se pudo generar el PDF. Probá de nuevo. (${detalleError})`);
      setBusy(false);
    }
  };

  return (
    <Modal title="Generar reporte PDF" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className={formStyles.field}>
          <label className={formStyles.label} htmlFor="statement-type">Tipo de reporte</label>
          <select
            id="statement-type"
            className={formStyles.select}
            value={soloHoy ? 'hoy' : 'completo'}
            onChange={(e) => setSoloHoy(e.target.value === 'hoy')}
          >
            <option value="hoy">Situación actual de cuentas</option>
            <option value="completo">Estado de cuenta por período</option>
          </select>
        </div>

        <div className={formStyles.field}>
          <label className={formStyles.label} htmlFor="statement-bank">Cuentas</label>
          <select id="statement-bank" className={formStyles.select} value={bankId} onChange={(e) => setBankId(e.target.value)}>
            <option value="">Todas las cuentas</option>
            {data.banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nombre}
              </option>
            ))}
          </select>
        </div>

        {!soloHoy && (
          <>
            <div className={formStyles.field}>
              <label className={formStyles.label} htmlFor="statement-period">Período</label>
              <select
                id="statement-period"
                className={formStyles.select}
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
              >
                <option value="mes">Mes actual</option>
                <option value="mesPasado">Mes anterior</option>
                {corte && desdeCorte && desdeCorte <= hoy && (
                  <option value="corte">Desde el último cierre ({formatDateShort(corte.fecha)})</option>
                )}
                <option value="fechas">Período personalizado</option>
              </select>
            </div>

            {period === 'fechas' && (
              <div className={formStyles.row}>
                <div className={formStyles.field}>
                  <label className={formStyles.label} htmlFor="statement-from">Desde</label>
                  <input id="statement-from" className={formStyles.input} type="date" max={hoy} value={desde} onChange={(e) => setDesde(e.target.value)} />
                </div>
                <div className={formStyles.field}>
                  <label className={formStyles.label} htmlFor="statement-to">Hasta</label>
                  <input id="statement-to" className={formStyles.input} type="date" max={hoy} value={hasta} onChange={(e) => setHasta(e.target.value)} />
                </div>
              </div>
            )}

            <div className={formStyles.field}>
              <label className={formStyles.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={detalle}
                  onChange={(e) => setDetalle(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: 'var(--gold)' }}
                />
                Incluir detalle de movimientos
              </label>
            </div>
          </>
        )}

        {error && <div className={formStyles.error}>{error}</div>}

        <div className={formStyles.actions}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" icon={<FileText size={16} />} disabled={busy}>
            {busy ? 'Generando…' : 'Descargar PDF'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
