// lib/tono/jsx-runtime.js — el de React, pasando antes los colores por el tono de la app (lib/tono/props.js). Lo pone jsconfig.json (jsxImportSource).
import * as R from 'react/jsx-runtime'
import { conTono } from './props'
export const Fragment = R.Fragment
export const jsx = (type, props, key) => R.jsx(type, conTono(type, props), key)
export const jsxs = (type, props, key) => R.jsxs(type, conTono(type, props), key)
