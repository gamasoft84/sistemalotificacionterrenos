import React, { useState, useEffect, useRef } from 'react';
import type { Proyecto } from '../db';
import { calcularProyecto, type CalculosProyecto } from '../types';
import '../styles/Formulario.css';

interface FormularioProyectoProps {
  proyectoEditar?: Proyecto;
  onGuardar: (proyecto: Omit<Proyecto, 'id' | 'fechaCreacion'>, id?: number) => void;
  onCancelar: () => void;
}

export const FormularioProyecto: React.FC<FormularioProyectoProps> = ({
  proyectoEditar,
  onGuardar,
  onCancelar
}) => {
  const formRef = useRef<HTMLFormElement>(null);
  const [nombre, setNombre] = useState('');
  const [precioAdquisicion, setPrecioAdquisicion] = useState(0);
  const [noHectareas, setNoHectareas] = useState(0);
  const [lotesPorHectarea, setLotesPorHectarea] = useState(0);
  const [permisos, setPermisos] = useState(0);
  const [totalLuz, setTotalLuz] = useState(0);
  const [totalAgua, setTotalAgua] = useState(0);
  const [topografia, setTopografia] = useState(0);
  const [otros, setOtros] = useState(0);
  const [gastosTitulacion, setGastosTitulacion] = useState(0);
  const [maquina, setMaquina] = useState(10000);
  const [precioSugeridoManual, setPrecioSugeridoManual] = useState<number | undefined>(undefined);
  const [notas, setNotas] = useState('');

  const [calculos, setCalculos] = useState<CalculosProyecto | null>(null);

  // Atajo de teclado Ctrl+S para guardar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (proyectoEditar) {
      setNombre(proyectoEditar.nombre);
      setPrecioAdquisicion(proyectoEditar.precioAdquisicion);
      setNoHectareas(proyectoEditar.noHectareas);
      setLotesPorHectarea(proyectoEditar.lotesPorHectarea);
      setPermisos(proyectoEditar.permisos);
      setTotalLuz(proyectoEditar.totalLuz);
      setTotalAgua(proyectoEditar.totalAgua);
      setTopografia(proyectoEditar.topografia);
      setOtros(proyectoEditar.otros);
      setGastosTitulacion(proyectoEditar.gastosTitulacion || 0);
      setPrecioSugeridoManual(proyectoEditar.precioSugeridoManual);
      setNotas(proyectoEditar.notas || '');
    }
  }, [proyectoEditar]);

  useEffect(() => {
    if (precioAdquisicion > 0 && noHectareas > 0 && lotesPorHectarea > 0) {
      const resultado = calcularProyecto(
        precioAdquisicion,
        noHectareas,
        lotesPorHectarea,
        permisos,
        totalLuz,
        totalAgua,
        topografia,
        otros,
        gastosTitulacion,
        maquina
      );
      
      // Si hay un precio sugerido manual, recalcular ingreso y ganancia neta
      if (precioSugeridoManual !== undefined && precioSugeridoManual > 0) {
        const ingresoTotalActualizado = precioSugeridoManual * resultado.totalLotes;
        const gananciaBrutaActualizada = ingresoTotalActualizado - resultado.gastoTotal;
        const sat30Actualizado = gananciaBrutaActualizada * 0.30;
        const ganancia = gananciaBrutaActualizada;
        const gananciaNeta = ganancia - precioAdquisicion;
        
        setCalculos({
          ...resultado,
          precioSugerido: precioSugeridoManual,
          desglosePrecioSugerido: {
            ...resultado.desglosePrecioSugerido,
            precioFinal: precioSugeridoManual
          },
          ingresoTotal: ingresoTotalActualizado,
          sat30: sat30Actualizado,
          ganancia,
          gananciaNeta
        });
      } else {
        setCalculos(resultado);
      }
    } else {
      setCalculos(null);
    }
  }, [precioAdquisicion, noHectareas, lotesPorHectarea, permisos, totalLuz, totalAgua, topografia, otros, gastosTitulacion, maquina, precioSugeridoManual]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validaciones
    if (!nombre.trim()) {
      alert('⚠️ El nombre del proyecto es obligatorio');
      return;
    }
    
    if (precioAdquisicion <= 0) {
      alert('⚠️ El precio de adquisición debe ser mayor a 0');
      return;
    }
    
    if (noHectareas <= 0) {
      alert('⚠️ El número de hectáreas debe ser mayor a 0');
      return;
    }
    
    if (lotesPorHectarea <= 0) {
      alert('⚠️ Los lotes por hectárea deben ser mayor a 0');
      return;
    }
    
    // Validar que no haya valores negativos
    if (permisos < 0 || totalLuz < 0 || totalAgua < 0 || topografia < 0 || otros < 0 || gastosTitulacion < 0) {
      alert('⚠️ Los valores no pueden ser negativos');
      return;
    }
    
    // Alerta si la ganancia es negativa o muy baja
    if (calculos && calculos.ganancia < 0) {
      if (!confirm('⚠️ ALERTA: Este proyecto tiene ganancia NEGATIVA. ¿Desea continuar de todos modos?')) {
        return;
      }
    } else if (calculos && calculos.ganancia < calculos.gastoTotal * 0.1) {
      if (!confirm('⚠️ La ganancia es menor al 10% del gasto total. ¿Desea continuar?')) {
        return;
      }
    }
    
    const proyecto: Omit<Proyecto, 'id' | 'fechaCreacion'> = {
      nombre,
      precioAdquisicion,
      noHectareas,
      lotesPorHectarea,
      permisos,
      totalLuz,
      totalAgua,
      topografia,
      otros,
      gastosTitulacion,
      precioSugeridoManual,
      notas
    };

    onGuardar(proyecto, proyectoEditar?.id);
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

  return (
    <div className="formulario-container">
      <h2>{proyectoEditar ? 'Editar Proyecto' : 'Nuevo Proyecto'}</h2>
      <p className="atajos-info">💡 Tip: Usa <kbd>Ctrl+S</kbd> para guardar o <kbd>Esc</kbd> para cancelar</p>
      
      <form ref={formRef} onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-section">
            <h3>Datos del Proyecto</h3>
            
            <div className="form-group">
              <label>Nombre del Proyecto</label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                placeholder="Ej: Vista Azul"
              />
            </div>

            <div className="form-group">
              <label>Precio Adquisición</label>
              <input
                type="number"
                value={precioAdquisicion}
                onChange={(e) => setPrecioAdquisicion(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>No. Hectáreas</label>
              <input
                type="number"
                value={noHectareas}
                onChange={(e) => setNoHectareas(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>Lotes por Hectárea</label>
              <input
                type="number"
                value={lotesPorHectarea}
                onChange={(e) => setLotesPorHectarea(Number(e.target.value))}
                required
                min="0"
              />
            </div>

            <div className="form-group">
              <label>Permisos</label>
              <input
                type="number"
                value={permisos}
                onChange={(e) => setPermisos(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>Total Luz</label>
              <input
                type="number"
                value={totalLuz}
                onChange={(e) => setTotalLuz(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>Total Agua</label>
              <input
                type="number"
                value={totalAgua}
                onChange={(e) => setTotalAgua(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>Topografía</label>
              <input
                type="number"
                value={topografia}
                onChange={(e) => setTopografia(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>Otros</label>
              <input
                type="number"
                value={otros}
                onChange={(e) => setOtros(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>Gastos de Titulación</label>
              <input
                type="number"
                value={gastosTitulacion}
                onChange={(e) => setGastosTitulacion(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>Maquina (por lote)</label>
              <input
                type="number"
                value={maquina}
                onChange={(e) => setMaquina(Number(e.target.value))}
                required
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group form-group-full">
              <label>Notas / Observaciones</label>
              <textarea
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Agrega comentarios, detalles o recordatorios sobre este proyecto..."
                rows={4}
                className="textarea-notas"
              />
            </div>
          </div>

          {calculos && (
            <div className="form-section resultados">
              <h3>Vista Azul</h3>
              
              <div className="resultados-grid">
                <div className="resultado-item">
                  <strong>Precio Adquisición:</strong>
                  <span>{formatCurrency(precioAdquisicion)}</span>
                </div>
                <div className="resultado-item">
                  <strong>No hectáreas:</strong>
                  <span>{formatNumber(noHectareas)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Lotes por hectárea:</strong>
                  <span>{lotesPorHectarea}</span>
                </div>
                <div className="resultado-item">
                  <strong>Total lotes:</strong>
                  <span>{calculos.totalLotes}</span>
                </div>
                <div className="resultado-item">
                  <strong>Permisos:</strong>
                  <span>{formatCurrency(permisos)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Total Luz:</strong>
                  <span>{formatCurrency(totalLuz)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Total Agua:</strong>
                  <span>{formatCurrency(totalAgua)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Topografía:</strong>
                  <span>{formatCurrency(topografia)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Otros:</strong>
                  <span>{formatCurrency(otros)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Gastos de Titulación:</strong>
                  <span>{formatCurrency(gastosTitulacion)}</span>
                </div>
              </div>

              <h4>Gastos por Lote</h4>
              <div className="resultados-grid">
                <div className="resultado-item">
                  <strong>Precio bruto:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.precioBruto)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Máquina:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.maquina)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Permiso por lote:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.permisoPorLote)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Luz:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.luz)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Agua:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.agua)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Topografía:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.topografia)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Otros:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.otros)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Titulación:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.titulacion)}</span>
                </div>
                <div className="resultado-item total">
                  <strong>TOTAL:</strong>
                  <span>{formatCurrency(calculos.gastosPorLote.total)}</span>
                </div>       
              </div>

              <h4>Desglose Precio Sugerido por Lote</h4>
              <div className="resultados-grid desglose-precio">
                <div className="resultado-item">
                  <strong>Gastos por lote:</strong>
                  <span>{formatCurrency(calculos.desglosePrecioSugerido.gastosPorLote)}</span>
                </div>
                <div className="resultado-item">
                  <strong>+ Ganancia 30%:</strong>
                  <span>{formatCurrency(calculos.desglosePrecioSugerido.ganancia30Monto)}</span>
                </div>
                <div className="resultado-item">
                  <strong>+ SAT 30%:</strong>
                  <span>{formatCurrency(calculos.desglosePrecioSugerido.sat30Monto)}</span>
                </div>                
                <div className="resultado-item total">
                  <strong>Subtotal:</strong>
                  <span>{formatCurrency(calculos.desglosePrecioSugerido.subtotal)}</span>
                </div>
                <div className="resultado-item highlight editable-precio">
                  <strong>Precio sugerido final:</strong>
                  <input
                    type="number"
                    value={precioSugeridoManual ?? calculos.desglosePrecioSugerido.precioFinal}
                    onChange={(e) => setPrecioSugeridoManual(Number(e.target.value))}
                    className="precio-input"
                    min="0"
                    step="1000"
                  />
                </div>
              </div>

              <div className="resultados-grid">
                <div className="resultado-item">
                  <strong>Gasto total:</strong>
                  <span>{formatCurrency(calculos.gastoTotal)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Ingreso total:</strong>
                  <span>{formatCurrency(calculos.ingresoTotal)}</span>
                </div>
                <div className="resultado-item">
                  <strong>Ganancia:</strong>
                  <span>{formatCurrency(calculos.ganancia)}</span>
                </div>
                <div className={`resultado-item ${calculos.ganancia >= calculos.ganancia30 ? 'success' : 'warning'}`}>
                  <strong>Ganancia Neta:</strong>
                  <span>{formatCurrency(calculos.gananciaNeta)}</span>
                </div>
              </div>

              {calculos.ganancia < calculos.ganancia30 && (
                <div className="alerta">
                  ⚠️ La ganancia ({formatCurrency(calculos.ganancia)}) es menor al 30% deseado ({formatCurrency(calculos.ganancia30)})
                </div>
              )}

              {/* Simulador de Escenarios */}
              <div className="simulador-seccion">
                <h4>🎯 Simulador de Escenarios</h4>
                <p className="simulador-descripcion">
                  ¿Qué pasa si cambias el precio de venta?
                </p>
                
                <div className="simulador-grid">
                  {[-20, -10, 10, 20].map(porcentaje => {
                    const precioSimulado = Math.round(calculos.precioSugerido * (1 + porcentaje / 100) / 1000) * 1000;
                    const ingresoSimulado = precioSimulado * calculos.totalLotes;
                    const gananciaSimulada = ingresoSimulado - calculos.gastoTotal;
                    const margenSimulado = ((gananciaSimulada / calculos.gastoTotal) * 100).toFixed(1);

                    return (
                      <div key={porcentaje} className="escenario-card">
                        <div className="escenario-header">
                          <span className={porcentaje < 0 ? 'porcentaje-negativo' : 'porcentaje-positivo'}>
                            {porcentaje > 0 ? '+' : ''}{porcentaje}%
                          </span>
                        </div>
                        <div className="escenario-datos">
                          <div className="escenario-dato">
                            <small>Precio/Lote:</small>
                            <strong>{formatCurrency(precioSimulado)}</strong>
                          </div>
                          <div className="escenario-dato">
                            <small>Ingreso:</small>
                            <span>{formatCurrency(ingresoSimulado)}</span>
                          </div>
                          <div className="escenario-dato">
                            <small>Ganancia:</small>
                            <span className={gananciaSimulada < 0 ? 'text-danger' : 'text-success'}>
                              {formatCurrency(gananciaSimulada)}
                            </span>
                          </div>
                          <div className="escenario-dato">
                            <small>Margen:</small>
                            <span className={parseFloat(margenSimulado) >= 30 ? 'text-success' : 'text-warning'}>
                              {margenSimulado}%
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="form-actions">
          <button type="button" onClick={onCancelar} className="btn-secondary">
            Cancelar
          </button>
          <button type="submit" className="btn-primary">
            {proyectoEditar ? 'Actualizar' : 'Guardar'} Proyecto
          </button>
        </div>
      </form>
    </div>
  );
};
