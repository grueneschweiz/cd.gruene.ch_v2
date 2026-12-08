import {BubbleImageUrls} from "../canvas/campaign/CampaignConstants";

/**
 * @type {Map<string, Promise<HTMLImageElement>>}
 */
const loading = new Map();

/**
 * Load the bubble image of the given language (see BubbleLanguages). Every
 * image is loaded once. A failed load may be retried.
 *
 * @param {string} lang
 * @returns {Promise<HTMLImageElement>}
 */
export function loadBubbleImage(lang) {
    if (!BubbleImageUrls[lang]) {
        return Promise.reject(new Error(`No bubble for language '${lang}'.`));
    }

    if (!loading.has(lang)) {
        const promise = new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error(`Failed to load ${BubbleImageUrls[lang]}.`));
            image.src = BubbleImageUrls[lang];
        });

        promise.catch(() => loading.delete(lang));
        loading.set(lang, promise);
    }

    return loading.get(lang);
}
