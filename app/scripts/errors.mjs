// What the converter found wrong. An error stops the build; a warning is only reported.
export const errors = []
export let currentCourse = ''
/** The course being read: its name opens every message. */
export const openCourse = (id) => (currentCourse = id)
export const fail = (where, msg) => errors.push(`${currentCourse ? currentCourse + ' › ' : ''}${where}: ${msg}`)
// Something older lessons may still lack: reported, and the build goes on (see the quality ratchet below).
export const warnings = []
export const warn = (where, msg) => warnings.push(`${currentCourse ? currentCourse + ' › ' : ''}${where}: ${msg}`)
