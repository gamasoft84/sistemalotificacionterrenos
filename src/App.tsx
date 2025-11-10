import { useState } from 'react';
import type { Proyecto } from './db';
import { db } from './db';
import { FormularioProyecto } from './components/FormularioProyecto';
import { ListaProyectos } from './components/ListaProyectos';
import './App.css';

function App() {
  const [vistaActual, setVistaActual] = useState<'lista' | 'formulario'>('lista');
  const [proyectoEditar, setProyectoEditar] = useState<Proyecto | undefined>(undefined);
  const [refreshKey, setRefreshKey] = useState(0);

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
    if (id) {
      // Actualizar proyecto existente
      await db.proyectos.update(id, {
        ...proyecto,
        fechaCreacion: new Date()
      });
    } else {
      // Crear nuevo proyecto
      await db.proyectos.add({
        ...proyecto,
        fechaCreacion: new Date()
      });
    }

    setVistaActual('lista');
    setProyectoEditar(undefined);
    setRefreshKey((prev) => prev + 1);
  };

  const handleCancelar = () => {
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
