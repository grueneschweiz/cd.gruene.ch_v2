import FontFaceObserver from "fontfaceobserver";

const timeout = 10000;

/**
 * @type {Map<string, Promise>}
 */
const loading = new Map();

/**
 * Load a font family declared with @font-face (see fonts.blade.php).
 * Every family is loaded once: later calls get the same promise. A failed
 * load may be retried.
 *
 * @param {string} family
 * @returns {Promise}
 */
export function loadFont(family) {
    if (!loading.has(family)) {
        const promise = new FontFaceObserver(family).load(null, timeout);
        promise.catch(() => loading.delete(family));
        loading.set(family, promise);
    }

    return loading.get(family);
}

/**
 * @param {string[]} families
 * @returns {Promise}
 */
export function loadFonts(families) {
    return Promise.all(families.map(loadFont));
}
