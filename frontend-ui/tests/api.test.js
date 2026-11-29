import { describe, it, expect, vi, beforeEach } from 'vitest';

/*
 * Tests de la corrección de Sonar jssecurity:S7044 (API Traversal).
 * Se sustituye el cliente HTTP por un mock para capturar la ruta que cada
 * función de src/api/ pasa a apiFetch, sin hacer peticiones reales.
 */
vi.mock('../src/api/http', () => ({
  API_URL: 'http://localhost:8080',
  apiFetch: vi.fn(() => Promise.resolve(null)),
  leerJwt: vi.fn(() => null),
  alRechazarseToken: vi.fn(() => () => {}),
  ApiError: class ApiError extends Error {},
}));

import { apiFetch } from '../src/api/http';
import { obtenerRecomendaciones } from '../src/api/analitica';
import {
  obtenerPelicula,
  obtenerSala,
  actualizarCine,
  eliminarCine,
  actualizarPelicula,
  eliminarPelicula,
  actualizarSala,
  eliminarSala,
  actualizarSesion,
  obtenerSesion,
  obtenerCine,
} from '../src/api/cartelera';
import {
  obtenerButacasOcupadas,
  obtenerReserva,
  cancelarReserva,
  iniciarPagoRedsys,
  confirmarPagoRedsys,
} from '../src/api/reservas';
import {
  obtenerPerfil,
  actualizarPerfil,
  obtenerHistorial,
  revisarSolicitudRol,
  asignarRolUsuario,
} from '../src/api/usuarios';

const TOKEN = 'token-de-prueba';
const DATOS = { campo: 'valor' };
const ID_MALICIOSO = '../../admin';
const ID_MALICIOSO_CODIFICADO = '..%2F..%2Fadmin';

/** [nombre, llamada con un id, ruta esperada con ese id] */
const CASOS = [
  // analitica.js
  ['obtenerRecomendaciones', (id) => obtenerRecomendaciones(id, TOKEN), (id) => `/api/recommendations/users/${id}`],
  // cartelera.js
  ['obtenerPelicula', (id) => obtenerPelicula(id), (id) => `/api/v1/movies/${id}`],
  ['obtenerSala', (id) => obtenerSala(id, TOKEN), (id) => `/api/v1/rooms/${id}`],
  ['actualizarCine', (id) => actualizarCine(id, DATOS, TOKEN), (id) => `/api/v1/cinemas/${id}`],
  ['eliminarCine', (id) => eliminarCine(id, TOKEN), (id) => `/api/v1/cinemas/${id}`],
  ['actualizarPelicula', (id) => actualizarPelicula(id, DATOS, TOKEN), (id) => `/api/v1/movies/${id}`],
  ['eliminarPelicula', (id) => eliminarPelicula(id, TOKEN), (id) => `/api/v1/movies/${id}`],
  ['actualizarSala', (id) => actualizarSala(id, DATOS, TOKEN), (id) => `/api/v1/rooms/${id}`],
  ['eliminarSala', (id) => eliminarSala(id, TOKEN), (id) => `/api/v1/rooms/${id}`],
  ['actualizarSesion', (id) => actualizarSesion(id, DATOS, TOKEN), (id) => `/api/v1/sessions/${id}`],
  ['obtenerSesion', (id) => obtenerSesion(id, TOKEN), (id) => `/api/v1/sessions/${id}`],
  ['obtenerCine', (id) => obtenerCine(id), (id) => `/api/v1/cinemas/${id}`],
  // reservas.js
  ['obtenerButacasOcupadas', (id) => obtenerButacasOcupadas(id), (id) => `/v1/reservations/shows/${id}/seats`],
  ['obtenerReserva', (id) => obtenerReserva(id, TOKEN), (id) => `/v1/reservations/${id}`],
  ['cancelarReserva', (id) => cancelarReserva(id, TOKEN), (id) => `/v1/reservations/${id}`],
  ['iniciarPagoRedsys', (id) => iniciarPagoRedsys(id, TOKEN), (id) => `/v1/reservations/${id}/payment/redsys`],
  ['confirmarPagoRedsys', (id) => confirmarPagoRedsys(id, DATOS, TOKEN), (id) => `/v1/reservations/${id}/payment/redsys/confirm`],
  // usuarios.js
  ['obtenerPerfil', (id) => obtenerPerfil(id, TOKEN), (id) => `/v1/iam/users/${id}`],
  ['actualizarPerfil', (id) => actualizarPerfil(id, DATOS, TOKEN), (id) => `/v1/iam/users/${id}`],
  ['obtenerHistorial', (id) => obtenerHistorial(id, TOKEN), (id) => `/v1/iam/users/${id}/history`],
  ['revisarSolicitudRol', (id) => revisarSolicitudRol(id, DATOS, TOKEN), (id) => `/v1/iam/role-requests/${id}`],
  ['asignarRolUsuario', (id) => asignarRolUsuario(id, DATOS, TOKEN), (id) => `/v1/iam/users/${id}/role`],
];

/** Ruta que recibió apiFetch en su última llamada */
function rutaEnviada() {
  expect(apiFetch).toHaveBeenCalledTimes(1);
  return apiFetch.mock.calls[0][0];
}

describe('Codificación de ids en las rutas de src/api (Sonar S7044)', () => {
  beforeEach(() => {
    apiFetch.mockClear();
  });

  it('cubre las 22 funciones modificadas', () => {
    expect(CASOS).toHaveLength(22);
  });

  describe.each(CASOS)('%s', (_nombre, llamar, rutaEsperada) => {
    it('con un id normal la ruta es la misma que antes', async () => {
      await llamar(42);
      expect(rutaEnviada()).toBe(rutaEsperada(42));
    });

    it('con un id malicioso la ruta queda codificada y sin "../"', async () => {
      await llamar(ID_MALICIOSO);
      const ruta = rutaEnviada();
      expect(ruta).toBe(rutaEsperada(ID_MALICIOSO_CODIFICADO));
      expect(ruta).toContain('%2F');
      expect(ruta).not.toContain('../');
      // Al resolverla como URL, sigue apuntando al mismo recurso
      const base = new URL(rutaEsperada('X'), 'http://localhost').pathname;
      const prefijo = base.slice(0, base.indexOf('X'));
      expect(new URL(ruta, 'http://localhost').pathname.startsWith(prefijo)).toBe(true);
    });
  });
});
