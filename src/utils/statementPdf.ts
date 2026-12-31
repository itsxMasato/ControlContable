import type { jsPDF } from 'jspdf';
import type { CellInput, RowInput } from 'jspdf-autotable';
import type { Currency } from '../types';
import { formatMoney } from './currency';
import { formatDateShort, todayISO } from './dates';
import type { Statement } from './statement';

type RGB = [number, number, number];
const INK: RGB = [32, 36, 42];
const SOFT: RGB = [105, 112, 120];
const LINE: RGB = [216, 219, 223];
const SHADE: RGB = [243, 244, 246];
const RED: RGB = [176, 48, 40];
const MARGIN = 14;

/** Las fuentes estándar de PDF no tienen emojis ni espacios especiales: se quitan para no imprimir basura. */
function clean(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u00A0\u202F\u2009]/g, ' ')
    .replace(/\u2212/g, '-')
    .replace(/[^\x20-\x7E\u00A1-\u00FF\u20AC\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export async function createStatementPdf(
  statement: Statement,
  options: {
    currency: Currency;
    titular: string;
    detalle: boolean;
    /** Reporte corto: solo cómo están las cuentas al cierre, sin período ni movimientos. */
    soloHoy?: boolean;
  }
): Promise<jsPDF> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const { cuentas, cambio } = statement;
  const posicion = options.soloHoy ? statement.posicionApp : statement.posicion;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const width = pageWidth - MARGIN * 2;
  const unaCuenta = cuentas.length === 1;
  let y = 18;

  const money = (n: number) => clean(formatMoney(n, options.currency));
  const amount = (n: number, bold = false): CellInput => ({
    content: money(n),
    styles: { halign: 'right', textColor: n < 0 ? RED : INK, fontStyle: bold ? 'bold' : 'normal' },
  });
  const optional = (n: number): CellInput => (n === 0 ? '' : amount(n));
  const right = (content: string): CellInput => ({ content, styles: { halign: 'right' } });

  const ensure = (height: number) => {
    if (y + height > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };
  const heading = (text: string, sub?: string) => {
    ensure(34); // que el título no quede solo al final de una página
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...INK);
    doc.text(clean(text), MARGIN, y);
    y += 5;
    if (sub) {
      doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...SOFT);
      doc.text(clean(sub), MARGIN, y);
      y += 4;
    }
  };
  const note = (text: string) => {
    doc.setFont('helvetica', 'normal').setFontSize(8.5);
    const lines = doc.splitTextToSize(clean(text), width) as string[];
    ensure(lines.length * 3.8);
    doc.setTextColor(...SOFT).text(lines, MARGIN, y);
    y += lines.length * 3.8 + 1.5;
  };
  const table = (config: { head?: RowInput[]; body: RowInput[]; foot?: RowInput[]; columnStyles?: Record<number, object> }) => {
    autoTable(doc, {
      ...config,
      startY: y,
      margin: { left: MARGIN, right: MARGIN, top: 18, bottom: 18 },
      theme: 'plain',
      showFoot: 'lastPage',
      rowPageBreak: 'avoid',
      styles: { font: 'helvetica', fontSize: 9, textColor: INK, cellPadding: 1.8, lineColor: LINE, lineWidth: { bottom: 0.2 }, overflow: 'linebreak' },
      headStyles: { fillColor: SHADE, textColor: SOFT, fontStyle: 'bold', fontSize: 8 },
      footStyles: { fillColor: SHADE, fontStyle: 'bold' },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  };

  // ---- Encabezado ----
  doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(...INK);
  doc.text(options.soloHoy ? 'Situación actual de cuentas' : 'Estado de cuenta', MARGIN, y);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...SOFT);
  doc.text('Libro de Gastos', pageWidth - MARGIN, y, { align: 'right' });
  y += 7;
  doc.setFontSize(10);
  const encabezado = [
    options.soloHoy
      ? `Al ${formatDateShort(statement.hasta)}`
      : `Período: del ${formatDateShort(statement.desde)} al ${formatDateShort(statement.hasta)}`,
    `Cuentas: ${unaCuenta ? `${cuentas[0].nombre} (${cuentas[0].tipo})` : `todas (${cuentas.length})`}`,
    ...(options.titular ? [`Titular: ${options.titular}`] : []),
    `Moneda: ${options.currency}${options.soloHoy ? '' : ` · Emitido el ${formatDateShort(todayISO())}`}`,
  ];
  for (const line of encabezado) {
    doc.text(clean(line), MARGIN, y);
    y += 4.8;
  }
  y += 5;

  // ---- 1. Situación al cierre ----
  if (options.soloHoy) heading('Situación financiera');
  else heading('1. Situación financiera', `Al ${formatDateShort(statement.hasta)}`);
  table({
    body: [
      ['Activos (lo que tenés)', amount(posicion.activos)],
      ['Pasivos (lo que debés)', amount(posicion.deudas)],
    ],
    foot: [['Patrimonio neto (activos - pasivos)', amount(posicion.neto, true)]],
  });

  const notaProgramados = () => {
    const n = statement.programados;
    if (n === 0) return;
    note(
      `${options.soloHoy ? 'Igual que en la app, estos números' : 'Estos números son los mismos de la app y'} ya cuentan ${n} movimiento${n === 1 ? '' : 's'} con fecha futura.${options.soloHoy ? '' : ' Las secciones 1 a 3 no los incluyen, por eso el saldo puede ser distinto.'}`
    );
  };
  const numerarPaginas = () => {
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...SOFT);
      doc.text(`Página ${p} de ${pages}`, pageWidth - MARGIN, pageHeight - 9, { align: 'right' });
    }
  };

  if (options.soloHoy) {
    heading('Detalle por cuenta');
    table({
      head: [['Cuenta', right('Saldo'), right('Reservado'), right('Disponible')]],
      body: cuentas.map((c) => [
        `${clean(c.nombre)}\n${clean(c.tipo)}`,
        amount(c.app.saldo),
        c.app.uso ? amount(c.app.uso.apartado) : right('-'),
        c.app.uso ? amount(c.app.uso.disponible, true) : right('-'),
      ]),
    });
    if (cuentas.some((c) => c.app.saldo < 0)) note('Los saldos negativos (en rojo) son dinero que debés.');
    if (cuentas.some((c) => c.app.uso?.apartado)) note('Reservado: dinero con un destino asignado; se resta del saldo para calcular el disponible.');
    if (cuentas.some((c) => c.app.uso && c.liability)) note('En tarjetas de crédito, el disponible es crédito, no dinero propio.');
    notaProgramados();
    note('Documento informativo hecho con tus propios registros: no lo emitió un banco.');
    numerarPaginas();
    return doc;
  }

  // ---- 2. Qué cambió ----
  const signed = (label: string, n: number): RowInput => [`${n < 0 ? '-' : '+'} ${label}`, amount(Math.abs(n))];
  heading('2. Variación del período');
  table({
    body: [
      ['Saldo inicial', amount(cambio.inicial)],
      ['+ Ingresos', amount(cambio.ingresos)],
      ['- Gastos', amount(cambio.gastos)],
      ...(cambio.aportesMetas ? [['- Aportes a metas de ahorro', amount(cambio.aportesMetas)] as RowInput] : []),
      ...(cambio.transferencias
        ? [signed(unaCuenta ? 'Transferencias con tus otras cuentas' : 'Transferencias con cuentas eliminadas', cambio.transferencias)]
        : []),
      ...(cambio.ajustes ? [signed('Ajustes por conciliación (diferencias con el banco)', cambio.ajustes)] : []),
    ],
    foot: [['= Saldo final', amount(cambio.final, true)]],
  });

  // ---- 3. Por cuenta ----
  heading('3. Resumen por cuenta');
  table({
    head: [['Cuenta', right('Saldo inicial'), right('+ Entradas'), right('- Salidas'), right('= Saldo final')]],
    body: cuentas.map((c) => [
      `${clean(c.nombre)}\n${clean(c.tipo)}`,
      amount(c.inicial),
      amount(c.entradas),
      amount(c.salidas),
      amount(c.final, true),
    ]),
    foot: unaCuenta
      ? undefined
      : [
          [
            'Total',
            amount(cambio.inicial, true),
            amount(cuentas.reduce((s, c) => s + c.entradas, 0), true),
            amount(cuentas.reduce((s, c) => s + c.salidas, 0), true),
            amount(cambio.final, true),
          ],
        ],
  });
  if (cuentas.some((c) => c.final < 0 || c.inicial < 0)) note('Los saldos negativos (en rojo) son dinero que debés.');
  if (!unaCuenta) {
    note('Entradas y salidas incluyen las transferencias entre tus cuentas. En la sección 2 no aparecen porque mover dinero propio no es ingreso ni gasto.');
  }
  y += 3;

  // ---- 4. Disponible hoy ----
  const conDisponible = cuentas.filter((c) => c.app.uso);
  if (conDisponible.length > 0) {
    heading('4. Disponibilidad actual', 'Coincide con lo que muestra hoy la app, aunque el período sea anterior');
    table({
      head: [['Cuenta', right('Saldo en la app'), right('Reservado'), right('Disponible')]],
      body: conDisponible.map((c) => [
        clean(c.nombre),
        amount(c.app.saldo),
        amount(c.app.uso!.apartado),
        amount(c.app.uso!.disponible, true),
      ]),
    });
    if (conDisponible.some((c) => c.liability)) note('En tarjetas de crédito, disponible = límite - deuda - reservado. Es crédito, no dinero propio.');
  }
  notaProgramados();
  y += 3;

  // ---- Movimientos ----
  if (options.detalle) {
    for (const c of cuentas) {
      heading(`Movimientos: ${c.nombre}`, c.liability ? `${c.tipo} · Las salidas aumentan la deuda y las entradas la reducen` : c.tipo);
      table({
        head: [['Fecha', 'Detalle', right('Entradas'), right('Salidas'), right('Saldo')]],
        body: [
          [formatDateShort(statement.desde), 'Saldo inicial', '', '', amount(c.inicial, true)],
          ...c.movimientos.map((m): RowInput => [
            formatDateShort(m.fecha),
            clean(m.detalle),
            optional(m.entrada),
            optional(m.salida),
            amount(m.saldo),
          ]),
        ],
        foot: [['', 'Totales y saldo final', amount(c.entradas, true), amount(c.salidas, true), amount(c.final, true)]],
        columnStyles: { 0: { cellWidth: 25 }, 2: { cellWidth: 30 }, 3: { cellWidth: 30 }, 4: { cellWidth: 32 } },
      });
      y += 3;
    }
  }

  note(
    'Cada movimiento aparece en la fecha que le pusiste en la app. Documento informativo hecho con tus propios registros: no es un estado de cuenta emitido por un banco.'
  );

  numerarPaginas();
  return doc;
}
