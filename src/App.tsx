import { useState, useEffect } from 'react';
import type { Proyecto } from './db';
import { db } from './db';
import { FormularioProyecto } from './components/FormularioProyecto';
import { ListaProyectos } from './components/ListaProyectos';
import './App.css';

function App() {
  const [vistaActual, setVistaActual] = useState<'lista' | 'formulario'>('lista');
  const [proyectoEditar, setProyectoEditar] = useState<Proyecto | undefined>(undefined);
  const [refreshKey, setRefreshKey] = useState(0);

  // Atajos de teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+N: Nuevo proyecto (solo en lista)
      if (e.ctrlKey && e.key === 'n' && vistaActual === 'lista') {
        e.preventDefault();
        handleNuevoProyecto();
      }
      
      // Escape: Cancelar (solo en formulario)
      if (e.key === 'Escape' && vistaActual === 'formulario') {
        e.preventDefault();
        handleCancelar();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [vistaActual]);

  const handleNuevoProyecto = () => {
    setProyectoEditar(undefined);
    setVistaActual('formulario');
  };

  const handleEditarProyecto = (proyecto: Proyecto) => {
    setProyectoEditar(proyecto);
    setVistaActual('formulario');
  };

  const handleGuardarProyecto = async (
    proyecto: Omit<Proyecto, 'id' | 'fechaCreacion'>,
    id?: number
  ) => {
    try {
      if (id) {
        // Actualizar proyecto existente
        await db.proyectos.update(id, {
          ...proyecto
        });
        alert('✅ Proyecto actualizado exitosamente');
      } else {
        // Crear nuevo proyecto
        await db.proyectos.add({
          ...proyecto,
          fechaCreacion: new Date()
        });
        alert('✅ Proyecto creado exitosamente');
      }

      setVistaActual('lista');
      setProyectoEditar(undefined);
      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      console.error('Error al guardar proyecto:', error);
      alert('❌ Error al guardar el proyecto. Por favor, intente nuevamente.');
    }
  };

  const handleCancelar = () => {
    if (proyectoEditar) {
      if (!confirm('¿Desea cancelar la edición? Los cambios no guardados se perderán.')) {
        return;
      }
    }
    setVistaActual('lista');
    setProyectoEditar(undefined);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>📊 Sistema de Lotificación de Terrenos</h1>
        <p>Calcula las ganancias de tus proyectos inmobiliarios</p>
      </header>

      <main className="app-main">
        {vistaActual === 'lista' ? (
          <ListaProyectos
            onEditar={handleEditarProyecto}
            onNuevo={handleNuevoProyecto}
            refresh={refreshKey}
          />
        ) : (
          <FormularioProyecto
            proyectoEditar={proyectoEditar}
            onGuardar={handleGuardarProyecto}
            onCancelar={handleCancelar}
          />
        )}
      </main>

      <footer className="app-footer">
        <p>© 2025 Sistema de Venta de Terrenos</p>
      </footer>
    </div>
  );
}

export default App;
