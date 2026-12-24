/**
 * Fachada de los actores: personas (actors/person.js) y coches
 * (actors/car.js). Importa desde aquí.
 *
 * AGENTE CODIFICADOR: lee AGENTS.md antes de tocar estos archivos. Las
 * animaciones reciben velocidades y aceleraciones de physics.js; nunca
 * mueven al actor en el mundo.
 */
export { createPerson } from './actors/person.js'
export { createCar } from './actors/car.js'
export { createTractor, LOADER } from './actors/tractor.js'
export { setContactShadows } from './actors/mesh.js'
