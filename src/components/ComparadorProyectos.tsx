import React from 'react';
import type { Proyecto } from '../db';
import { calcularProyecto } from '../types';
import '../styles/Comparador.css';

interface ComparadorProyectosProps {
  proyectos: Proyecto[];
  onCerrar: () => void;
}

export const ComparadorProyectos: React.FC<ComparadorProyectosProps> = ({ proyectos, onCerrar }) => {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: 0
    }).format(value);
  };

  const calcularConPrecioManual = (proyecto: Proyecto) => {
    const resultado = calcularProyecto(
      proyecto.precioAdquisicion,
      proyecto.noHectareas,
      proyecto.lotesPorHectarea,
      proyecto.permisos,
      proyecto.totalLuz,
      proyecto.totalAgua,
      proyecto.topografia,
      proyecto.otros,
      proyecto.gastosTitulacion || 0
    );

    if (proyecto.precioSugeridoManual !== undefined && proyecto.precioSugeridoManual > 0) {
      const ingresoTotalActualizado = proyecto.precioSugeridoManual * resultado.totalLotes;
      const gananciaBrutaActualizada = ingresoTotalActualizado - resultado.gastoTotal;
      const ganancia = gananciaBrutaActualizada;
      const gananciaNeta = ganancia - proyecto.precioAdquisicion;
      
      return {
        ...resultado,
        precioSugerido: proyecto.precioSugeridoManual,
        ingresoTotal: ingresoTotalActualizado,
        ganancia,
        gananciaNeta
      };
    }

    return resultado;
  };

  return (
    <div className="comparador-overlay">
      <div className="comparador-container">
        <div className="comparador-header">
          <h2>📊 Comparador de Proyectos</h2>
          <button onClick={onCerrar} className="btn-cerrar">✕</button>
        </div>

        <div className="comparador-grid">
          {proyectos.map((proyecto) => {
            const calculos = calcularConPrecioManual(proyecto);
            const margen = ((calculos.ganancia / calculos.gastoTotal) * 100).toFixed(1);

            return (
              <div key={proyecto.id} className="comparador-card">
                <h3>{proyecto.nombre}</h3>
                
                <div className="comparador-seccion">
                  <h4>Inversión</h4>
                  <div className="comparador-dato">
                    <span>Gasto Total:</span>
                    <strong>{formatCurrency(calculos.gastoTotal)}</strong>
                  </div>
                </div>

                <div className="comparador-seccion">
                  <h4>Terreno</h4>
                  <div className="comparador-dato">
                    <span>Hectáreas:</span>
                    <strong>{proyecto.noHectareas}</strong>
                  </div>
                  <div className="comparador-dato">
                    <span>Total Lotes:</span>
                    <strong>{calculos.totalLotes}</strong>
                  </div>
                  <div className="comparador-dato">
                    <span>Precio/Lote:</span>
                    <strong>{formatCurrency(calculos.precioSugerido)}</strong>
                  </div>
                </div>

                <div className="comparador-seccion">
                  <h4>Rentabilidad</h4>
                  <div className="comparador-dato">
                    <span>Ingreso Total:</span>
                    <strong>{formatCurrency(calculos.ingresoTotal)}</strong>
                  </div>
                  <div className="comparador-dato">
                    <span>Ganancia:</span>
                    <strong>{formatCurrency(calculos.ganancia)}</strong>
                  </div>
                  <div className="comparador-dato highlight">
                    <span>Ganancia Neta:</span>
                    <strong>{formatCurrency(calculos.gananciaNeta)}</strong>
                  </div>
                  <div className="comparador-dato highlight">
                    <span>Margen:</span>
                    <strong className={parseFloat(margen) >= 50 ? 'text-success' : parseFloat(margen) >= 25 ? 'text-warning' : 'text-danger'}>
                      {margen}%
                    </strong>
                  </div>
                </div>

                <div className="comparador-seccion">
                  <h4>Gasto por Lote</h4>
                  <div className="comparador-dato-small">
                    <span>Terreno:</span>
                    <span>{formatCurrency(calculos.gastosPorLote.precioBruto)}</span>
                  </div>
                  <div className="comparador-dato-small">
                    <span>Permiso:</span>
                    <span>{formatCurrency(calculos.gastosPorLote.permisoPorLote)}</span>
                  </div>
                  <div className="comparador-dato-small">
                    <span>Luz:</span>
                    <span>{formatCurrency(calculos.gastosPorLote.luz)}</span>
                  </div>
                  <div className="comparador-dato-small">
                    <span>Agua:</span>
                    <span>{formatCurrency(calculos.gastosPorLote.agua)}</span>
                  </div>
                  <div className="comparador-dato-small">
                    <span>Topografía:</span>
                    <span>{formatCurrency(calculos.gastosPorLote.topografia)}</span>
                  </div>
                  <div className="comparador-dato-small">
                    <span>Titulación:</span>
                    <span>{formatCurrency(calculos.gastosPorLote.titulacion)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {proyectos.length < 2 && (
          <div className="comparador-mensaje">
            <p>⚠️ Selecciona al menos 2 proyectos para comparar</p>
          </div>
        )}
      </div>
    </div>
  );
};
