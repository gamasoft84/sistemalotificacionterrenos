export interface CalculosProyecto {
  totalLotes: number;
  gastosPorLote: {
    precioBruto: number;
    maquina: number;
    permisoPorLote: number;
    luz: number;
    agua: number;
    topografia: number;
    otros: number;
    titulacion: number;
    total: number;
    sat30PorLote: number;
    ganancia30PorLote: number;
  };
  precioSugerido: number;
  desglosePrecioSugerido: {
    gastosPorLote: number;
    sat30Monto: number;
    ganancia30Monto: number;
    subtotal: number;
    precioFinal: number;
  };
  gastoTotal: number;
  ingresoTotal: number;
  ganancia30: number;
  sat30: number;
  ganancia: number;
  gananciaNeta: number;
}

export function calcularProyecto(
  precioAdquisicion: number,
  noHectareas: number,
  lotesPorHectarea: number,
  permisos: number,
  totalLuz: number,
  totalAgua: number,
  topografia: number,
  otros: number = 0,
  gastosTitulacion: number = 0,
  maquina: number = 10000
): CalculosProyecto {
  // Calcular total de lotes
  const totalLotes = Math.floor(noHectareas * lotesPorHectarea);

  // Calcular gastos por lote
  const precioBruto = precioAdquisicion / totalLotes;
  const permisoPorLote = permisos / totalLotes;
  const luz = totalLuz / totalLotes;
  const agua = totalAgua / totalLotes;
  const topografiaPorLote = topografia / totalLotes;
  const otrosPorLote = otros / totalLotes;
  const titulacionPorLote = gastosTitulacion / totalLotes;

  const totalGastoPorLote = precioBruto + maquina + permisoPorLote + luz + agua + topografiaPorLote + otrosPorLote + titulacionPorLote;



  // Desglose detallado del precio sugerido
  const ganancia30Monto = totalGastoPorLote * 0.3; // SAT sobre ganancias
  const sat30Monto = (totalGastoPorLote + ganancia30Monto) * 0.3; // Ganancia deseada
  const subtotalAntes = totalGastoPorLote + sat30Monto + ganancia30Monto;
   // Redondear a miles (ej: 94158 -> 95000)
  const precioSugerido = Math.ceil(subtotalAntes / 1000) * 1000;

  // Calcular gasto total
  const gastoTotal = precioAdquisicion + permisos + totalLuz + totalAgua + topografia + otros + gastosTitulacion + (maquina * totalLotes) + (sat30Monto * totalLotes);

  // Calcular ingreso total
  const ingresoTotal = precioSugerido * totalLotes;

  // Calcular ganancia bruta
  const gananciaBruta = ingresoTotal - gastoTotal;

  // Calcular SAT 30%
  const sat30 = gananciaBruta * 0.30;

  // Calcular ganancia (antes era ganancia neta)
  const ganancia = gananciaBruta;

  // Calcular ganancia neta (ganancia - precio de adquisición)
  const gananciaNeta = ganancia - precioAdquisicion;

  // Calcular 30% de ganancia deseada sobre inversión
  const ganancia30 = precioAdquisicion * 1.30;

  return {
    totalLotes,
    gastosPorLote: {
      precioBruto,
      maquina,
      permisoPorLote,
      luz,
      agua,
      topografia: topografiaPorLote,
      otros: otrosPorLote,
      titulacion: titulacionPorLote,
      total: totalGastoPorLote,
      sat30PorLote: sat30Monto,
      ganancia30PorLote: ganancia30Monto
    },
    precioSugerido,
    desglosePrecioSugerido: {
      gastosPorLote: totalGastoPorLote,
      sat30Monto,
      ganancia30Monto,
      subtotal: subtotalAntes,
      precioFinal: precioSugerido
    },
    gastoTotal,
    ingresoTotal,
    ganancia30,
    sat30,
    ganancia,
    gananciaNeta
  };
}
