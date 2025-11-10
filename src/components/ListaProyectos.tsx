import React, { useState, useEffect } from 'react';
import type { Proyecto } from '../db';
import { db } from '../db';
import { calcularProyecto } from '../types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import '../styles/ListaProyectos.css';

interface ListaProyectosProps {
  onEditar: (proyecto: Proyecto) => void;
  onNuevo: () => void;
  refresh: number;
}

export const ListaProyectos: React.FC<ListaProyectosProps> = ({ onEditar, onNuevo, refresh }) => {
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [proyectoSeleccionado, setProyectoSeleccionado] = useState<Proyecto | null>(null);

  useEffect(() => {
    cargarProyectos();
  }, [refresh]);

  const cargarProyectos = async () => {
    const todosLosProyectos = await db.proyectos.toArray();
    setProyectos(todosLosProyectos);
  };

  const eliminarProyecto = async (id: number) => {
    if (window.confirm('¿Está seguro de eliminar este proyecto?')) {
      await db.proyectos.delete(id);
      cargarProyectos();
      if (proyectoSeleccionado?.id === id) {
        setProyectoSeleccionado(null);
      }
    }
  };

  const verDetalle = (proyecto: Proyecto) => {
    setProyectoSeleccionado(proyecto);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: 2
    }).format(value);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  };

  const formatDate = (date: Date | undefined) => {
    if (!date) return 'Fecha no disponible';
    const fecha = date instanceof Date ? date : new Date(date);
    return new Intl.DateTimeFormat('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(fecha);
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
      proyecto.otros
    );

    // Si hay un precio sugerido manual, recalcular ingreso y ganancia neta
    if (proyecto.precioSugeridoManual !== undefined && proyecto.precioSugeridoManual > 0) {
      const ingresoTotalActualizado = proyecto.precioSugeridoManual * resultado.totalLotes;
      const gananciaBrutaActualizada = ingresoTotalActualizado - resultado.gastoTotal;
      const sat30Actualizado = gananciaBrutaActualizada * 0.30;
      const gananciaNeta = gananciaBrutaActualizada;
      
      return {
        ...resultado,
        precioSugerido: proyecto.precioSugeridoManual,
        desglosePrecioSugerido: {
          ...resultado.desglosePrecioSugerido,
          precioFinal: proyecto.precioSugeridoManual
        },
        ingresoTotal: ingresoTotalActualizado,
        sat30: sat30Actualizado,
        gananciaNeta
      };
    }

    return resultado;
  };

  const exportarPDF = (proyecto: Proyecto) => {
    const calculos = calcularConPrecioManual(proyecto);

    const doc = new jsPDF();

    // Título
    doc.setFontSize(18);
    doc.text(`Proyecto: ${proyecto.nombre}`, 14, 20);

    // Datos del proyecto
    doc.setFontSize(12);
    doc.text('Datos del Proyecto', 14, 35);

    autoTable(doc, {
      startY: 40,
      head: [['Concepto', 'Valor']],
      body: [
        ['Precio Adquisición', formatCurrency(proyecto.precioAdquisicion)],
        ['No. Hectáreas', formatNumber(proyecto.noHectareas)],
        ['Lotes por Hectárea', proyecto.lotesPorHectarea.toString()],
        ['Total Lotes', calculos.totalLotes.toString()],
        ['Permisos', formatCurrency(proyecto.permisos)],
        ['Total Luz', formatCurrency(proyecto.totalLuz)],
        ['Total Agua', formatCurrency(proyecto.totalAgua)],
        ['Topografía', formatCurrency(proyecto.topografia)]
      ]
    });

    // Gastos por lote
    const finalY = (doc as any).lastAutoTable.finalY || 40;
    doc.text('Gastos por Lote', 14, finalY + 10);

    autoTable(doc, {
      startY: finalY + 15,
      head: [['Concepto', 'Monto']],
      body: [
        ['Precio Bruto', formatCurrency(calculos.gastosPorLote.precioBruto)],
        ['Máquina', formatCurrency(calculos.gastosPorLote.maquina)],
        ['Permiso por Lote', formatCurrency(calculos.gastosPorLote.permisoPorLote)],
        ['Luz', formatCurrency(calculos.gastosPorLote.luz)],
        ['Agua', formatCurrency(calculos.gastosPorLote.agua)],
        ['Topografía', formatCurrency(calculos.gastosPorLote.topografia)],
        ['TOTAL', formatCurrency(calculos.gastosPorLote.total)]
      ]
    });

    // Resumen financiero
    const finalY2 = (doc as any).lastAutoTable.finalY || 40;
    doc.text('Resumen Financiero', 14, finalY2 + 10);

    autoTable(doc, {
      startY: finalY2 + 15,
      head: [['Concepto', 'Monto']],
      body: [
        ['Gasto Total', formatCurrency(calculos.gastoTotal)],
        ['Ingreso Total', formatCurrency(calculos.ingresoTotal)],
        ['SAT 30%', formatCurrency(calculos.sat30)],
        ['Ganancia 30%', formatCurrency(calculos.ganancia30)],
        ['Precio Sugerido', formatCurrency(calculos.precioSugerido)],
        ['Ganancia Neta', formatCurrency(calculos.gananciaNeta)]
      ]
    });

    doc.save(`${proyecto.nombre.replace(/\s/g, '_')}.pdf`);
  };

  const exportarExcel = (proyecto: Proyecto) => {
    const calculos = calcularConPrecioManual(proyecto);

    const datosProyecto = [
      ['Proyecto:', proyecto.nombre],
      [],
      ['Datos del Proyecto'],
      ['Precio Adquisición', proyecto.precioAdquisicion],
      ['No. Hectáreas', proyecto.noHectareas],
      ['Lotes por Hectárea', proyecto.lotesPorHectarea],
      ['Total Lotes', calculos.totalLotes],
      ['Permisos', proyecto.permisos],
      ['Total Luz', proyecto.totalLuz],
      ['Total Agua', proyecto.totalAgua],
      ['Topografía', proyecto.topografia],
      [],
      ['Gastos por Lote'],
      ['Precio Bruto', calculos.gastosPorLote.precioBruto],
      ['Máquina', calculos.gastosPorLote.maquina],
      ['Permiso por Lote', calculos.gastosPorLote.permisoPorLote],
      ['Luz', calculos.gastosPorLote.luz],
      ['Agua', calculos.gastosPorLote.agua],
      ['Topografía', calculos.gastosPorLote.topografia],
      ['TOTAL', calculos.gastosPorLote.total],
      [],
      ['Resumen Financiero'],
      ['Gasto Total', calculos.gastoTotal],
      ['Ingreso Total', calculos.ingresoTotal],
      ['SAT 30%', calculos.sat30],
      ['Ganancia 30%', calculos.ganancia30],
      ['Precio Sugerido', calculos.precioSugerido],
      ['Ganancia Neta', calculos.gananciaNeta]
    ];

    const ws = XLSX.utils.aoa_to_sheet(datosProyecto);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Proyecto');
    XLSX.writeFile(wb, `${proyecto.nombre.replace(/\s/g, '_')}.xlsx`);
  };

  return (
    <div className="lista-container">
      <div className="lista-header">
        <h2>Proyectos Guardados</h2>
        <button onClick={onNuevo} className="btn-primary">
          + Nuevo Proyecto
        </button>
      </div>

      {proyectos.length === 0 ? (
        <div className="empty-state">
          <p>No hay proyectos guardados</p>
          <button onClick={onNuevo} className="btn-primary">
            Crear primer proyecto
          </button>
        </div>
      ) : (
        <div className="proyectos-grid">
          <div className="proyectos-lista">
            {proyectos.map((proyecto) => {
              const calculos = calcularConPrecioManual(proyecto);

              return (
                <div
                  key={proyecto.id}
                  className={`proyecto-card ${proyectoSeleccionado?.id === proyecto.id ? 'selected' : ''}`}
                  onClick={() => verDetalle(proyecto)}
                >
                  <h3>{proyecto.nombre}</h3>
                  <div className="proyecto-fecha">
                    <small>Creado: {formatDate(proyecto.fechaCreacion)}</small>
                  </div>
                  <div className="proyecto-info">
                    <div>
                      <strong>Total Lotes:</strong> {calculos.totalLotes}
                    </div>
                    <div>
                      <strong>Precio Sugerido:</strong> {formatCurrency(calculos.precioSugerido)}
                    </div>
                    <div>
                      <strong>Ganancia Neta:</strong> {formatCurrency(calculos.gananciaNeta)}
                    </div>
                  </div>
                  <div className="proyecto-acciones">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditar(proyecto);
                      }}
                      className="btn-edit"
                    >
                      Editar
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        exportarPDF(proyecto);
                      }}
                      className="btn-pdf"
                    >
                      PDF
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        exportarExcel(proyecto);
                      }}
                      className="btn-excel"
                    >
                      Excel
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (proyecto.id) eliminarProyecto(proyecto.id);
                      }}
                      className="btn-delete"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {proyectoSeleccionado && (
            <div className="proyecto-detalle">
              <h3>Detalle: {proyectoSeleccionado.nombre}</h3>
              {(() => {
                const calculos = calcularConPrecioManual(proyectoSeleccionado);

                return (
                  <>
                    <div className="detalle-seccion">
                      <h4>Datos del Proyecto</h4>
                      <table>
                        <tbody>
                          <tr>
                            <td>Precio Adquisición:</td>
                            <td>{formatCurrency(proyectoSeleccionado.precioAdquisicion)}</td>
                          </tr>
                          <tr>
                            <td>No. Hectáreas:</td>
                            <td>{formatNumber(proyectoSeleccionado.noHectareas)}</td>
                          </tr>
                          <tr>
                            <td>Lotes por Hectárea:</td>
                            <td>{proyectoSeleccionado.lotesPorHectarea}</td>
                          </tr>
                          <tr>
                            <td>Total Lotes:</td>
                            <td>{calculos.totalLotes}</td>
                          </tr>
                          <tr>
                            <td>Permisos:</td>
                            <td>{formatCurrency(proyectoSeleccionado.permisos)}</td>
                          </tr>
                          <tr>
                            <td>Total Luz:</td>
                            <td>{formatCurrency(proyectoSeleccionado.totalLuz)}</td>
                          </tr>
                          <tr>
                            <td>Total Agua:</td>
                            <td>{formatCurrency(proyectoSeleccionado.totalAgua)}</td>
                          </tr>
                          <tr>
                            <td>Topografía:</td>
                            <td>{formatCurrency(proyectoSeleccionado.topografia)}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="detalle-seccion">
                      <h4>Gastos por Lote</h4>
                      <table>
                        <tbody>
                          <tr>
                            <td>Precio Bruto:</td>
                            <td>{formatCurrency(calculos.gastosPorLote.precioBruto)}</td>
                          </tr>
                          <tr>
                            <td>Máquina:</td>
                            <td>{formatCurrency(calculos.gastosPorLote.maquina)}</td>
                          </tr>
                          <tr>
                            <td>Permiso por Lote:</td>
                            <td>{formatCurrency(calculos.gastosPorLote.permisoPorLote)}</td>
                          </tr>
                          <tr>
                            <td>Luz:</td>
                            <td>{formatCurrency(calculos.gastosPorLote.luz)}</td>
                          </tr>
                          <tr>
                            <td>Agua:</td>
                            <td>{formatCurrency(calculos.gastosPorLote.agua)}</td>
                          </tr>
                          <tr>
                            <td>Topografía:</td>
                            <td>{formatCurrency(calculos.gastosPorLote.topografia)}</td>
                          </tr>
                          <tr className="total-row">
                            <td><strong>TOTAL:</strong></td>
                            <td><strong>{formatCurrency(calculos.gastosPorLote.total)}</strong></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="detalle-seccion">
                      <h4>Resumen Financiero</h4>
                      <table>
                        <tbody>
                          <tr>
                            <td>Gasto Total:</td>
                            <td>{formatCurrency(calculos.gastoTotal)}</td>
                          </tr>
                          <tr>
                            <td>Ingreso Total:</td>
                            <td>{formatCurrency(calculos.ingresoTotal)}</td>
                          </tr>
                          <tr>
                            <td>SAT 30%:</td>
                            <td>{formatCurrency(calculos.sat30)}</td>
                          </tr>
                          <tr>
                            <td>Ganancia 30%:</td>
                            <td>{formatCurrency(calculos.ganancia30)}</td>
                          </tr>
                          <tr className="highlight-row">
                            <td><strong>Precio Sugerido:</strong></td>
                            <td><strong>{formatCurrency(calculos.precioSugerido)}</strong></td>
                          </tr>
                          <tr className={calculos.gananciaNeta >= calculos.ganancia30 ? 'success-row' : 'warning-row'}>
                            <td><strong>Ganancia Neta:</strong></td>
                            <td><strong>{formatCurrency(calculos.gananciaNeta)}</strong></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {calculos.gananciaNeta < calculos.ganancia30 && (
                      <div className="alerta">
                        ⚠️ La ganancia neta ({formatCurrency(calculos.gananciaNeta)}) es menor al 30% deseado ({formatCurrency(calculos.ganancia30)})
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
