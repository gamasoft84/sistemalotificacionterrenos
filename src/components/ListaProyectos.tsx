import React, { useState, useEffect } from 'react';
import type { Proyecto } from '../db';
import { db } from '../db';
import { calcularProyecto } from '../types';
import { ComparadorProyectos } from './ComparadorProyectos';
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
  const [busqueda, setBusqueda] = useState('');
  const [ordenamiento, setOrdenamiento] = useState<'nombre' | 'fecha' | 'ganancia'>('fecha');
  const [filtroGananciaMin, setFiltroGananciaMin] = useState<number | ''>('');
  const [filtroGananciaMax, setFiltroGananciaMax] = useState<number | ''>('');
  const [proyectosComparar, setProyectosComparar] = useState<Proyecto[]>([]);
  const [mostrarComparador, setMostrarComparador] = useState(false);

  useEffect(() => {
    cargarProyectos();
  }, [refresh]);

  const cargarProyectos = async () => {
    try {
      const todosLosProyectos = await db.proyectos.toArray();
      setProyectos(todosLosProyectos);
    } catch (error) {
      console.error('Error al cargar proyectos:', error);
      alert('❌ Error al cargar los proyectos. Recargue la página.');
    }
  };

  const eliminarProyecto = async (id: number) => {
    if (window.confirm('⚠️ ¿Está seguro de eliminar este proyecto? Esta acción no se puede deshacer.')) {
      try {
        await db.proyectos.delete(id);
        alert('✅ Proyecto eliminado exitosamente');
        cargarProyectos();
        if (proyectoSeleccionado?.id === id) {
          setProyectoSeleccionado(null);
        }
      } catch (error) {
        console.error('Error al eliminar proyecto:', error);
        alert('❌ Error al eliminar el proyecto. Por favor, intente nuevamente.');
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
      proyecto.otros,
      proyecto.gastosTitulacion || 0
    );

    // Si hay un precio sugerido manual, recalcular ingreso y ganancia neta
    if (proyecto.precioSugeridoManual !== undefined && proyecto.precioSugeridoManual > 0) {
      const ingresoTotalActualizado = proyecto.precioSugeridoManual * resultado.totalLotes;
      const gananciaBrutaActualizada = ingresoTotalActualizado - resultado.gastoTotal;
      const sat30Actualizado = gananciaBrutaActualizada * 0.30;
      const ganancia = gananciaBrutaActualizada;
      const gananciaNeta = ganancia - proyecto.precioAdquisicion;
      
      return {
        ...resultado,
        precioSugerido: proyecto.precioSugeridoManual,
        desglosePrecioSugerido: {
          ...resultado.desglosePrecioSugerido,
          precioFinal: proyecto.precioSugeridoManual
        },
        ingresoTotal: ingresoTotalActualizado,
        sat30: sat30Actualizado,
        ganancia,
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
        ['Topografía', formatCurrency(proyecto.topografia)],
        ['Gastos de Titulación', formatCurrency(proyecto.gastosTitulacion || 0)]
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
        ['Titulación', formatCurrency(calculos.gastosPorLote.titulacion)],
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
        ['Ganancia', formatCurrency(calculos.ganancia)],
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
      ['Gastos de Titulación', proyecto.gastosTitulacion || 0],
      [],
      ['Gastos por Lote'],
      ['Precio Bruto', calculos.gastosPorLote.precioBruto],
      ['Máquina', calculos.gastosPorLote.maquina],
      ['Permiso por Lote', calculos.gastosPorLote.permisoPorLote],
      ['Luz', calculos.gastosPorLote.luz],
      ['Agua', calculos.gastosPorLote.agua],
      ['Topografía', calculos.gastosPorLote.topografia],
      ['Titulación', calculos.gastosPorLote.titulacion],
      ['TOTAL', calculos.gastosPorLote.total],
      [],
      ['Resumen Financiero'],
      ['Gasto Total', calculos.gastoTotal],
      ['Ingreso Total', calculos.ingresoTotal],
      ['SAT 30%', calculos.sat30],
      ['Ganancia 30%', calculos.ganancia30],
      ['Precio Sugerido', calculos.precioSugerido],
      ['Ganancia', calculos.ganancia],
      ['Ganancia Neta', calculos.gananciaNeta]
    ];

    const ws = XLSX.utils.aoa_to_sheet(datosProyecto);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Proyecto');
    XLSX.writeFile(wb, `${proyecto.nombre.replace(/\s/g, '_')}.xlsx`);
  };

  // Filtrar y ordenar proyectos
  const proyectosFiltrados = proyectos
    .filter(proyecto => {
      // Filtro por búsqueda
      const nombreCoincide = proyecto.nombre.toLowerCase().includes(busqueda.toLowerCase());
      
      // Filtro por ganancia
      const calculos = calcularConPrecioManual(proyecto);
      const gananciaCumple = 
        (filtroGananciaMin === '' || calculos.ganancia >= filtroGananciaMin) &&
        (filtroGananciaMax === '' || calculos.ganancia <= filtroGananciaMax);
      
      return nombreCoincide && gananciaCumple;
    })
    .sort((a, b) => {
      if (ordenamiento === 'nombre') {
        return a.nombre.localeCompare(b.nombre);
      } else if (ordenamiento === 'fecha') {
        const fechaA = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
        const fechaB = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
        return fechaB - fechaA; // Más reciente primero
      } else if (ordenamiento === 'ganancia') {
        const gananciaA = calcularConPrecioManual(a).ganancia;
        const gananciaB = calcularConPrecioManual(b).ganancia;
        return gananciaB - gananciaA; // Mayor ganancia primero
      }
      return 0;
    });

  const exportarTodos = () => {
    try {
      if (proyectos.length === 0) {
        alert('⚠️ No hay proyectos para exportar');
        return;
      }

      const datosExportar = proyectos.map(proyecto => ({
        ...proyecto,
        fechaCreacion: proyecto.fechaCreacion.toISOString()
      }));

      const dataStr = JSON.stringify(datosExportar, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `proyectos_backup_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      
      alert('✅ Proyectos exportados exitosamente');
    } catch (error) {
      console.error('Error al exportar:', error);
      alert('❌ Error al exportar proyectos');
    }
  };

  const importarProyectos = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = async (e: Event) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      
      if (!file) return;

      try {
        const text = await file.text();
        const proyectosImportados = JSON.parse(text) as Proyecto[];
        
        if (!Array.isArray(proyectosImportados)) {
          throw new Error('Formato de archivo inválido');
        }

        const confirmar = confirm(`¿Desea importar ${proyectosImportados.length} proyecto(s)? Esto NO eliminará los proyectos existentes.`);
        
        if (confirmar) {
          for (const proyecto of proyectosImportados) {
            // Convertir fechaCreacion de string a Date
            const proyectoAImportar = {
              ...proyecto,
              fechaCreacion: new Date(proyecto.fechaCreacion),
              id: undefined // Generar nuevo ID
            };
            await db.proyectos.add(proyectoAImportar);
          }
          
          alert(`✅ ${proyectosImportados.length} proyecto(s) importado(s) exitosamente`);
          cargarProyectos();
        }
      } catch (error) {
        console.error('Error al importar:', error);
        alert('❌ Error al importar proyectos. Verifique que el archivo sea válido.');
      }
    };
    
    input.click();
  };

  const exportarTodosExcel = () => {
    try {
      if (proyectos.length === 0) {
        alert('⚠️ No hay proyectos para exportar');
        return;
      }

      const datosExcel = proyectos.map(proyecto => {
        const calculos = calcularConPrecioManual(proyecto);
        return {
          'Nombre': proyecto.nombre,
          'Fecha Creación': new Date(proyecto.fechaCreacion).toLocaleDateString('es-MX'),
          'Precio Adquisición': proyecto.precioAdquisicion,
          'Hectáreas': proyecto.noHectareas,
          'Lotes/Hectárea': proyecto.lotesPorHectarea,
          'Total Lotes': calculos.totalLotes,
          'Permisos': proyecto.permisos,
          'Luz': proyecto.totalLuz,
          'Agua': proyecto.totalAgua,
          'Topografía': proyecto.topografia,
          'Otros': proyecto.otros,
          'Gastos de Titulación': proyecto.gastosTitulacion || 0,
          'Gasto Total': calculos.gastoTotal,
          'Precio Sugerido': calculos.precioSugerido,
          'Ingreso Total': calculos.ingresoTotal,
          'Ganancia': calculos.ganancia,
          'Ganancia Neta': calculos.gananciaNeta,
          'Margen %': ((calculos.ganancia / calculos.gastoTotal) * 100).toFixed(2),
          'Notas': proyecto.notas || ''
        };
      });

      const ws = XLSX.utils.json_to_sheet(datosExcel);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Todos los Proyectos');
      XLSX.writeFile(wb, `todos_proyectos_${new Date().toISOString().split('T')[0]}.xlsx`);
      
      alert('✅ Proyectos exportados a Excel exitosamente');
    } catch (error) {
      console.error('Error al exportar a Excel:', error);
      alert('❌ Error al exportar proyectos');
    }
  };

  return (
    <div className="lista-container">
      <div className="lista-header">
        <h2>Proyectos Guardados</h2>
        <div className="header-acciones">
          {proyectos.length > 0 && (
            <>
              {proyectosComparar.length > 0 && (
                <button 
                  onClick={() => setMostrarComparador(true)} 
                  className="btn-comparar"
                  title={`Comparar ${proyectosComparar.length} proyecto(s)`}
                >
                  ⚖️ Comparar ({proyectosComparar.length})
                </button>
              )}
              <button onClick={exportarTodosExcel} className="btn-secondary" title="Exportar todos a Excel">
                📊 Excel
              </button>
              <button onClick={exportarTodos} className="btn-secondary" title="Exportar backup JSON">
                💾 Exportar
              </button>
              <button onClick={importarProyectos} className="btn-secondary" title="Importar desde JSON">
                📥 Importar
              </button>
            </>
          )}
          <button onClick={onNuevo} className="btn-primary" title="Atajo: Ctrl+N">
            + Nuevo Proyecto
          </button>
        </div>
      </div>
      
      {proyectos.length > 0 && (
        <>
          <p className="atajos-info">
            💡 Tip: Usa <kbd>Ctrl+N</kbd> para crear un nuevo proyecto
            {proyectos.length >= 2 && ' | Selecciona proyectos con checkbox para compararlos'}
          </p>
          {proyectosComparar.length > 0 && (
            <div className="seleccion-info">
              ✓ {proyectosComparar.length} proyecto(s) seleccionado(s) para comparar
              <button 
                onClick={() => setProyectosComparar([])} 
                className="btn-limpiar-seleccion"
              >
                Limpiar selección
              </button>
            </div>
          )}
        </>
      )}

      {/* Barra de búsqueda y filtros */}
      {proyectos.length > 0 && (
        <div className="filtros-container">
          <div className="filtro-busqueda">
            <input
              type="text"
              placeholder="🔍 Buscar por nombre..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="input-busqueda"
            />
          </div>
          
          <div className="filtros-controles">
            <div className="filtro-grupo">
              <label>Ordenar por:</label>
              <select 
                value={ordenamiento} 
                onChange={(e) => setOrdenamiento(e.target.value as 'nombre' | 'fecha' | 'ganancia')}
                className="select-ordenamiento"
              >
                <option value="fecha">Más reciente</option>
                <option value="ganancia">Mayor ganancia</option>
                <option value="nombre">Nombre A-Z</option>
              </select>
            </div>

            <div className="filtro-grupo">
              <label>Ganancia mín:</label>
              <input
                type="number"
                placeholder="$0"
                value={filtroGananciaMin}
                onChange={(e) => setFiltroGananciaMin(e.target.value === '' ? '' : Number(e.target.value))}
                className="input-filtro"
              />
            </div>

            <div className="filtro-grupo">
              <label>Ganancia máx:</label>
              <input
                type="number"
                placeholder="Sin límite"
                value={filtroGananciaMax}
                onChange={(e) => setFiltroGananciaMax(e.target.value === '' ? '' : Number(e.target.value))}
                className="input-filtro"
              />
            </div>

            {(busqueda || filtroGananciaMin !== '' || filtroGananciaMax !== '') && (
              <button 
                onClick={() => {
                  setBusqueda('');
                  setFiltroGananciaMin('');
                  setFiltroGananciaMax('');
                }}
                className="btn-limpiar-filtros"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>
      )}

      {proyectos.length === 0 ? (
        <div className="empty-state">
          <p>No hay proyectos guardados</p>
          <button onClick={onNuevo} className="btn-primary">
            Crear primer proyecto
          </button>
        </div>
      ) : proyectosFiltrados.length === 0 ? (
        <div className="empty-state">
          <p>No se encontraron proyectos con los filtros aplicados</p>
          <button 
            onClick={() => {
              setBusqueda('');
              setFiltroGananciaMin('');
              setFiltroGananciaMax('');
            }}
            className="btn-secondary"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="proyectos-grid">
          <div className="proyectos-lista">
            {proyectosFiltrados.map((proyecto) => {
              const calculos = calcularConPrecioManual(proyecto);
              
              // Calcular nivel de rentabilidad basado en ganancia
              const margenRentabilidad = calculos.gananciaNeta * 100 / (calculos.ganancia - calculos.gananciaNeta) ;
              let nivelRentabilidad = 'baja';
              if (margenRentabilidad >= 50) {
                nivelRentabilidad = 'alta';
              } else if (margenRentabilidad >= 25) {
                nivelRentabilidad = 'media';
              }

              const estaSeleccionado = proyectosComparar.some(p => p.id === proyecto.id);

              return (
                <div
                  key={proyecto.id}
                  className={`proyecto-card rentabilidad-${nivelRentabilidad} ${proyectoSeleccionado?.id === proyecto.id ? 'selected' : ''} ${estaSeleccionado ? 'comparando' : ''}`}
                >
                  <div className="proyecto-checkbox">
                    <input
                      type="checkbox"
                      checked={estaSeleccionado}
                      onChange={(e) => {
                        e.stopPropagation();
                        if (estaSeleccionado) {
                          setProyectosComparar(proyectosComparar.filter(p => p.id !== proyecto.id));
                        } else {
                          setProyectosComparar([...proyectosComparar, proyecto]);
                        }
                      }}
                      title="Seleccionar para comparar"
                    />
                  </div>
                  <div onClick={() => verDetalle(proyecto)} className="proyecto-contenido">
                    <div className="proyecto-header">
                      <h3>{proyecto.nombre}</h3>
                      <span className={`badge-rentabilidad ${nivelRentabilidad}`}>
                        {nivelRentabilidad === 'alta' ? '🟢 Alta' : nivelRentabilidad === 'media' ? '🟡 Media' : '🔴 Baja'}
                      </span>
                    </div>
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
                        <strong>Ganancia:</strong> {formatCurrency(calculos.ganancia)}
                      </div>
                      <div>
                        <strong>Ganancia Neta:</strong> {formatCurrency(calculos.gananciaNeta)}
                      </div>
                      <div>
                        <strong>Margen:</strong> {margenRentabilidad.toFixed(1)}%
                      </div>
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
                          <tr>
                            <td>Gastos de Titulación:</td>
                            <td>{formatCurrency(proyectoSeleccionado.gastosTitulacion || 0)}</td>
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
                          <tr>
                            <td>Titulación:</td>
                            <td>{formatCurrency(calculos.gastosPorLote.titulacion)}</td>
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
                          <tr>
                            <td><strong>Ganancia:</strong></td>
                            <td><strong>{formatCurrency(calculos.ganancia)}</strong></td>
                          </tr>
                          <tr className={calculos.ganancia >= calculos.ganancia30 ? 'success-row' : 'warning-row'}>
                            <td><strong>Ganancia Neta:</strong></td>
                            <td><strong>{formatCurrency(calculos.gananciaNeta)}</strong></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {calculos.ganancia < calculos.ganancia30 && (
                      <div className="alerta">
                        ⚠️ La ganancia ({formatCurrency(calculos.ganancia)}) es menor al 30% deseado ({formatCurrency(calculos.ganancia30)})
                      </div>
                    )}

                    {proyectoSeleccionado.notas && (
                      <div className="detalle-seccion">
                        <h4>Notas / Observaciones</h4>
                        <div className="notas-contenido">
                          {proyectoSeleccionado.notas}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {mostrarComparador && proyectosComparar.length > 0 && (
        <ComparadorProyectos
          proyectos={proyectosComparar}
          onCerrar={() => setMostrarComparador(false)}
        />
      )}
    </div>
  );
};
