// lib/tono/jsx-dev-runtime.js — igual que jsx-runtime.js, para `next dev`.
import * as R from 'react/jsx-dev-runtime'
import { conTono } from './props'
export const Fragment = R.Fragment
export const jsxDEV = (type, props, ...resto) => R.jsxDEV(type, conTono(type, props), ...resto)
