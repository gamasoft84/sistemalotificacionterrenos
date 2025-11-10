export interface CalculosProyecto {
  totalLotes: number;
  gastosPorLote: {
    precioBruto: number;
    maquina: number;
    permisoPorLote: number;
    luz: number;
    agua: number;
    topografia: number;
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

  const totalGastoPorLote = precioBruto + maquina + permisoPorLote + luz + agua + topografiaPorLote;

  // Calcular precio sugerido
  // Suma de gastos por lote + 30% SAT + 30% ganancia
  // Precio sugerido = totalGastoPorLote / 0.7 / 0.7
  // O: totalGastoPorLote * (1 + 0.30) * (1 + 0.30)
  const precioConGanancia = totalGastoPorLote * 1.3;
  const precioConSAT = precioConGanancia * 1.3;
  const precioSugerido = Math.ceil(precioConSAT);

  // Desglose detallado del precio sugerido
  const sat30Monto = totalGastoPorLote * 0.3; // SAT sobre ganancias
  const ganancia30Monto = (totalGastoPorLote + sat30Monto) * 0.3; // Ganancia deseada
  const subtotalAntes = totalGastoPorLote + sat30Monto + ganancia30Monto;

  // Calcular gasto total
  const gastoTotal = precioAdquisicion + permisos + totalLuz + totalAgua + topografia + (maquina * totalLotes);

  // Calcular ingreso total
  const ingresoTotal = precioSugerido * totalLotes;

  // Calcular ganancia bruta
  const gananciaBruta = ingresoTotal - gastoTotal;

  // Calcular SAT 30%
  const sat30 = gananciaBruta * 0.30;

  // Calcular ganancia neta
  const gananciaNeta = gananciaBruta - sat30;

  // Calcular 30% de ganancia deseada sobre inversión
  const ganancia30 = gastoTotal * 0.30;

  return {
    totalLotes,
    gastosPorLote: {
      precioBruto,
      maquina,
      permisoPorLote,
      luz,
      agua,
      topografia: topografiaPorLote,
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
    gananciaNeta
  };
}
