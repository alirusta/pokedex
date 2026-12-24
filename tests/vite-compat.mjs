import { registerHooks } from 'node:module'

// Vite resolves extensionless imports and JSON without attributes; plain Node does not
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context)
    } catch (err) {
      if (
        err.code === 'ERR_MODULE_NOT_FOUND' &&
        /^\.\.?\//.test(specifier) &&
        !specifier.endsWith('.js')
      ) {
        return nextResolve(`${specifier}.js`, context)
      }
      throw err
    }
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.json') && context.importAttributes?.type !== 'json') {
      return nextLoad(url, {
        ...context,
        importAttributes: { ...context.importAttributes, type: 'json' },
      })
    }
    return nextLoad(url, context)
  },
})

// trainerCard.js reads window.localStorage
globalThis.window ??= globalThis
