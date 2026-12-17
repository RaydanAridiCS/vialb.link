/**
 * Zod tries `new Function` once to see whether it may compile schemas. Our Content Security Policy forbids that, so the
 * answer is always no, and the attempt would only show up as a violation in the browser's console. This is what
 * `z.config({ jitless: true })` sets; done by hand, it does not load Zod on pages that have no form.
 */
Object.assign(globalThis, { __zod_globalConfig: { jitless: true } });

export {};
