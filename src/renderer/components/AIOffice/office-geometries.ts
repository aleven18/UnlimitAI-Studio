/**
 * Shared geometries for InstancedMesh instances in the OfficeRoom scene.
 *
 * Module-level geometries persist for the app lifetime (never disposed).
 * This is intentional — they are shared across renders and only freed when the
 * WebGL context is lost.
 */
import * as THREE from 'three'

/** Desk leg geometry — shared across 4 instances */
export const DESK_LEG_GEO = new THREE.BoxGeometry(0.06, 0.7, 0.06)

/** Vent slat geometry — shared across 4 instances in CeilingDetails */
export const VENT_SLAT_GEO = new THREE.BoxGeometry(0.01, 0.02, 0.14)

/** Sticky note geometry — shared across 5 instances in Whiteboard */
export const NOTE_INST_GEO = new THREE.PlaneGeometry(0.1, 0.1)

/** Unit-height book geometry — Y-scale per instance encodes actual book height */
export const BOOK_INST_GEO = new THREE.BoxGeometry(0.1, 1, 0.18)

/** Succulent leaf sphere — shared across 8 instances */
export const SUCCULENT_LEAF_GEO = new THREE.SphereGeometry(0.025, 6, 6)
