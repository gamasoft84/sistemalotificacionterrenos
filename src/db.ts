import Dexie, { type Table } from 'dexie';

export interface Proyecto {
  id?: number;
  nombre: string;
  precioAdquisicion: number;
  noHectareas: number;
  lotesPorHectarea: number;
  permisos: number;
  totalLuz: number;
  totalAgua: number;
  topografia: number;
  otros: number;
  gastosTitulacion: number;
  precioSugeridoManual?: number;
  fechaCreacion: Date;
  notas?: string;
}

export class VentaTerrenosDB extends Dexie {
  proyectos!: Table<Proyecto>;

  constructor() {
    super('VentaTerrenosDB');
    this.version(1).stores({
      proyectos: '++id, nombre, fechaCreacion'
    });
  }
}

export const db = new VentaTerrenosDB();
