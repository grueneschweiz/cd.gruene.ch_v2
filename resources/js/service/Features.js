/**
 * Feature flags, set by the server from the .env file (see home.blade.php
 * and config/app.php 'features').
 */
const features = (typeof window !== 'undefined' && window.features) || {};

/**
 * @param {string} name e.g. 'campaignPost'
 * @returns {boolean}
 */
export function featureEnabled(name) {
    return features[name] === true;
}
