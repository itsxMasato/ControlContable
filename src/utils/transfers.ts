import type { Bank, Transaction } from '../types';
import { isLiability, roundMoney } from './accounts';
import { bankBalance } from './calculations';

export interface TransferPreview {
  origenAntes: number;
  origenDespues: number;
  destinoAntes: number;
  destinoDespues: number;
  /**
   * El dinero sale de una cuenta donde se debe hacia una donde no: la deuda aumenta. Casi siempre
   * que alguien hace esto quería pagarla (la deuda debería ser el destino).
   */
  aumentaDeuda: boolean;
}

/** `transactions` no debe incluir las patas de la transferencia que se está editando. */
export function previewTransfer(origen: Bank, destino: Bank, monto: number, transactions: Transaction[]): TransferPreview {
  const origenAntes = bankBalance(origen, transactions);
  const destinoAntes = bankBalance(destino, transactions);
  // También cuenta como deuda una cuenta común en negativo (ej. una llamada "Debe" con saldo -300)
  const esDeuda = (bank: Bank, saldo: number) => isLiability(bank) || saldo < 0;
  return {
    origenAntes,
    origenDespues: roundMoney(origenAntes - monto),
    destinoAntes,
    destinoDespues: roundMoney(destinoAntes + monto),
    aumentaDeuda: esDeuda(origen, origenAntes) && origenAntes - monto < 0 && !esDeuda(destino, destinoAntes),
  };
}
