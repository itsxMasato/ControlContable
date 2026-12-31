import type { Allocation, Bank, Category, SavingsGoal, Transaction } from '../types';
import { accountTypeInfo, isLiability, roundMoney } from './accounts';
import { bankAllocatedTotal, bankAvailable, bankBalance, netWorthBreakdown, signedAmount } from './calculations';

export interface StatementMovement {
  fecha: string;
  detalle: string;
  entrada: number;
  salida: number;
  /** Saldo de la cuenta después de este movimiento. */
  saldo: number;
}

export interface StatementAccount {
  bankId: string;
  nombre: string;
  tipo: string;
  liability: boolean;
  inicial: number;
  entradas: number;
  salidas: number;
  final: number;
  movimientos: StatementMovement[];
  /** Los mismos números que muestra la app: cuentan todos los movimientos, también los de fecha futura. */
  app: {
    saldo: number;
    /** null si no aplica (préstamos y tarjetas sin límite cargado). */
    uso: { apartado: number; disponible: number } | null;
  };
}

export interface Statement {
  desde: string;
  hasta: string;
  cuentas: StatementAccount[];
  /** Posición al cierre: activos − deudas = neto. */
  posicion: { activos: number; deudas: number; neto: number };
  /** Lo mismo, pero con todos los movimientos, como en el Resumen de la app. */
  posicionApp: { activos: number; deudas: number; neto: number };
  /** inicial + ingresos − gastos − aportes + transferencias + ajustes = final. */
  cambio: {
    inicial: number;
    ingresos: number;
    gastos: number;
    aportesMetas: number;
    transferencias: number;
    ajustes: number;
    final: number;
  };
  /** Movimientos con fecha futura: no entran en el período, pero sí en los números de la app. */
  programados: number;
}

const sum = (values: number[]) => roundMoney(values.reduce((a, b) => a + b, 0));

/** Estado de cuenta de `bankIds` entre `desde` y `hasta` (ambas fechas incluidas; nunca más allá de `hoy`). */
export function buildStatement(input: {
  data: {
    banks: Bank[];
    categories: Category[];
    transactions: Transaction[];
    allocations: Allocation[];
    savingsGoals: SavingsGoal[];
  };
  bankIds: string[];
  desde: string;
  hasta: string;
  hoy: string;
}): Statement {
  const { data, bankIds, desde, hoy } = input;
  const hasta = input.hasta > hoy ? hoy : input.hasta;
  const banks = data.banks.filter((b) => bankIds.includes(b.id));
  const selected = data.transactions.filter((t) => bankIds.includes(t.bankId));
  const before = selected.filter((t) => t.fecha < desde);
  const upToEnd = selected.filter((t) => t.fecha <= hasta);
  const period = upToEnd.filter((t) => t.fecha >= desde);

  const detail = (t: Transaction): string => {
    if (t.transferId) {
      const other = data.transactions.find((o) => o.transferId === t.transferId && o.id !== t.id);
      const otherName = data.banks.find((b) => b.id === other?.bankId)?.nombre ?? 'cuenta eliminada';
      return `Transferencia ${t.tipo === 'gasto' ? 'hacia' : 'desde'} ${otherName}${t.nota ? ` - ${t.nota}` : ''}`;
    }
    const cat = data.categories.find((c) => c.id === t.categoryId);
    const cuota = t.cuotaNumero && t.cuotaTotalCuotas ? ` (cuota ${t.cuotaNumero}/${t.cuotaTotalCuotas})` : '';
    return `${cat?.nombre ?? 'Sin categoría'}${t.nota ? ` - ${t.nota}` : ''}${cuota}`;
  };

  const cuentas = banks.map((bank): StatementAccount => {
    const inicial = bankBalance(bank, before);
    let saldo = inicial;
    // En un mismo día van primero las entradas, para no mostrar saldos negativos que no ocurrieron
    const own = period
      .filter((t) => t.bankId === bank.id)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.tipo === b.tipo ? 0 : a.tipo === 'ingreso' ? -1 : 1));
    const movimientos = own.map((t): StatementMovement => {
      saldo = roundMoney(saldo + signedAmount(t));
      return {
        fecha: t.fecha,
        detalle: detail(t),
        entrada: t.tipo === 'ingreso' ? t.monto : 0,
        salida: t.tipo === 'gasto' ? t.monto : 0,
        saldo,
      };
    });
    const liability = isLiability(bank);
    const tieneDisponible = !liability || (bank.tipo === 'credito' && Boolean(bank.limiteCredito));
    return {
      bankId: bank.id,
      nombre: bank.nombre,
      tipo: accountTypeInfo(bank.tipo).label,
      liability,
      inicial,
      entradas: sum(movimientos.map((m) => m.entrada)),
      salidas: sum(movimientos.map((m) => m.salida)),
      final: bankBalance(bank, upToEnd),
      movimientos,
      app: {
        saldo: bankBalance(bank, selected),
        uso: tieneDisponible
          ? {
              apartado: roundMoney(bankAllocatedTotal(bank.id, data.allocations)),
              disponible: bankAvailable(bank, selected, data.allocations),
            }
          : null,
      },
    };
  });

  // Cada movimiento cae en un solo grupo, así la suma siempre explica el cambio de saldo
  const goalTxIds = new Set(data.savingsGoals.flatMap((g) => g.contributions.map((c) => c.transactionId)));
  const transfers = period.filter((t) => t.transferId);
  const adjustments = period.filter((t) => !t.transferId && t.ajusteCorteId);
  const real = period.filter((t) => !t.transferId && !t.ajusteCorteId);
  const goals = real.filter((t) => t.tipo === 'gasto' && goalTxIds.has(t.id));

  return {
    desde,
    hasta,
    cuentas,
    posicion: netWorthBreakdown(banks, upToEnd),
    posicionApp: netWorthBreakdown(banks, selected),
    cambio: {
      inicial: sum(cuentas.map((c) => c.inicial)),
      ingresos: sum(real.filter((t) => t.tipo === 'ingreso').map((t) => t.monto)),
      gastos: sum(real.filter((t) => t.tipo === 'gasto' && !goalTxIds.has(t.id)).map((t) => t.monto)),
      aportesMetas: sum(goals.map((t) => t.monto)),
      transferencias: sum(transfers.map(signedAmount)),
      ajustes: sum(adjustments.map(signedAmount)),
      final: sum(cuentas.map((c) => c.final)),
    },
    programados: selected.filter((t) => t.fecha > hoy).length,
  };
}
