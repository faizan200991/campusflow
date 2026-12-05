/**
 * Windows Application Control on some machines blocks rollup's native binary
 * (rollup.win32-x64-msvc.node → ERR_DLOPEN_FAILED), which breaks Vite/Vitest.
 * This postinstall step swaps rollup's loader for the WASM variant when the
 * native module cannot be loaded. Runs silently; skipped on success.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const root = process.cwd()

function nativeRollupBlocked() {
  try {
    require('rollup/dist/native.js')
    return false
  } catch {
    return true
  }
}

try {
  if (!nativeRollupBlocked()) {
    console.log('[postinstall] rollup native module OK — skipping WASM patch.')
    process.exit(0)
  }

  const wasmDist = path.join(root, 'node_modules/@rollup/wasm-node/dist')
  const rollupDist = path.join(root, 'node_modules/rollup/dist')
  if (!fs.existsSync(wasmDist) || !fs.existsSync(rollupDist)) {
    console.warn('[postinstall] rollup WASM patch skipped — packages missing.')
    process.exit(0)
  }

  fs.copyFileSync(path.join(wasmDist, 'native.js'), path.join(rollupDist, 'native.js'))
  fs.cpSync(path.join(wasmDist, 'wasm-node'), path.join(rollupDist, 'wasm-node'), { recursive: true })
  console.log('[postinstall] Applied rollup WASM fallback (native binary blocked by OS policy).')
} catch (error) {
  console.warn('[postinstall] rollup WASM patch failed:', error.message)
}
