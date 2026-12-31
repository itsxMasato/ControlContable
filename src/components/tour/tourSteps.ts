import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeftRight,
  BarChart3,
  CloudCheck,
  Hand,
  Landmark,
  LayoutDashboard,
  PiggyBank,
  Plus,
  Scissors,
  ShieldCheck,
  Tags,
  Target,
  Wallet,
} from 'lucide-react';

export interface TourStep {
  /** Ruta a la que hay que ir antes de mostrar el paso. */
  route: string;
  /** Selector del elemento a resaltar. Si no existe o no está visible, el paso se muestra centrado. */
  target?: string;
  icon: LucideIcon;
  title: string;
  body: string;
  /** Consejo extra, en una caja aparte. */
  tip?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    route: '/',
    icon: Hand,
    title: 'Bienvenido a tu Libro de Gastos',
    body: 'En unos pasos te mostramos cómo llevar tus cuentas, gastos, reservas y metas. Lo podés repetir cuando quieras desde Configuración.',
  },
  {
    route: '/',
    target: '[data-tour="hero"]',
    icon: LayoutDashboard,
    title: 'Resumen de tu saldo',
    body: 'Acá ves cuánto dinero tenés entre todas tus cuentas, lo que gastaste este mes y lo ahorrado. Si tenés tarjetas o préstamos, se muestra tu patrimonio neto: lo que tenés menos lo que debés.',
  },
  {
    route: '/',
    target: '[data-tour="account"]',
    icon: Wallet,
    title: 'Filtro por cuenta',
    body: 'Elegí una cuenta para ver solo sus números en el Resumen. Con "Todas las cuentas" ves el total consolidado.',
  },
  {
    route: '/',
    target: '[data-tour="new-tx"]',
    icon: Plus,
    title: 'Registro de movimientos',
    body: 'Con este botón anotás gastos e ingresos: monto, cuenta, categoría y una nota. También podés dividir una compra en cuotas.',
    tip: 'Anotá los gastos el mismo día. Si cargás algo repetido (mismo monto, cuenta y día), la app te avisa.',
  },
  {
    route: '/bancos',
    target: '[data-tour="banks-add"]',
    icon: Landmark,
    title: 'Registro de cuentas',
    body: 'Agregá cada lugar donde tenés dinero: banco, efectivo, billetera digital, financiera, inversión o un fondo aparte. Las tarjetas de crédito y los préstamos se cargan como deuda, con su límite.',
    tip: 'Poné el saldo real de hoy como saldo inicial: así los demás cálculos coinciden con tu banco.',
  },
  {
    route: '/bancos',
    target: '[data-tour="allocations"]',
    icon: PiggyBank,
    title: 'Reservas de dinero',
    body: 'Una reserva destina parte del saldo a algo concreto (renta, tarjeta, supermercado). Asociala a una categoría y tus gastos de esa categoría se descuentan de ahí automáticamente. El "Disponible" es tu saldo menos lo reservado.',
    tip: 'Si borrás o editás un gasto que salió de una reserva, el dinero vuelve a ella automáticamente.',
  },
  {
    route: '/categorias',
    target: '[data-tour="categories-add"]',
    icon: Tags,
    title: 'Categorías y presupuestos',
    body: 'Organizá tus gastos en categorías y subcategorías, cada una con su ícono. Si les ponés un presupuesto mensual, verás cuánto llevás gastado y te avisamos al pasarte.',
  },
  {
    route: '/transacciones',
    target: '[data-tour="tx-search"]',
    icon: ArrowLeftRight,
    title: 'Movimientos',
    body: 'Todos tus gastos e ingresos, agrupados por día. Buscá por nota, cuenta o categoría, filtrá por fechas y tocá cualquiera para editarlo. Las transferencias entre tus cuentas no cuentan como gasto.',
  },
  {
    route: '/ahorros',
    target: '[data-tour="goals-add"]',
    icon: Target,
    title: 'Metas de ahorro',
    body: 'Creá una meta con monto y fecha objetivo. Cada aporte se descuenta de la cuenta elegida y la app te estima cuándo la vas a alcanzar.',
  },
  {
    route: '/cortes',
    target: '[data-tour="cut-add"]',
    icon: Scissors,
    title: 'Cierres de período',
    body: 'Un cierre delimita un período (quincena, mes o el que elijas) y guarda un registro de tus saldos con ingresos, gastos y ahorro neto. Podés escribir el saldo real del banco: si no coincide, se registra un ajuste por la diferencia.',
    tip: 'Realizá un cierre cada vez que te llega el estado de cuenta: es la mejor forma de detectar movimientos que olvidaste anotar.',
  },
  {
    route: '/',
    target: '[data-tour="analysis"]',
    icon: BarChart3,
    title: 'Reportes, alertas y asistente',
    body: 'En Reportes ves tendencias por mes y año, y en Cierres el historial de tus cierres. Las Alertas te avisan de presupuestos excedidos y pagos próximos. El Asistente IA responde preguntas sobre tus finanzas.',
  },
  {
    route: '/',
    target: '[data-tour="sync"]',
    icon: CloudCheck,
    title: 'Respaldo de tus datos',
    body: 'Este indicador muestra si todo está respaldado en la nube. Sin internet podés seguir usando la app: los cambios se guardan en el teléfono y se suben solos al volver la conexión.',
  },
  {
    route: '/',
    icon: ShieldCheck,
    title: 'Configuración inicial recomendada',
    body: 'Te recomendamos este orden: 1) creá tus cuentas, 2) revisá tus categorías, 3) registrá tus movimientos y 4) creá reservas para tus pagos fijos. En el Resumen tenés una lista de primeros pasos que se marca sola.',
  },
];
