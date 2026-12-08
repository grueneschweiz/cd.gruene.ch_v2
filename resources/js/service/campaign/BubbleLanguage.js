import {BubbleLanguages} from "../canvas/campaign/CampaignConstants";

const logoLanguages = {
    'alternative': BubbleLanguages.de,
    'alternative-baar': BubbleLanguages.de,
    'alternative-cham': BubbleLanguages.de,
    'alternative-risch': BubbleLanguages.de,
    'alternative-stadt-zug': BubbleLanguages.de,
    'alternative-unteraegeri': BubbleLanguages.de,
    'basta': BubbleLanguages.de,
    'gruene': BubbleLanguages.de,
    'junge-gruene': BubbleLanguages.de,
    'verts': BubbleLanguages.fr,
    'vert-e-s': BubbleLanguages.fr,
    'jeunes-vert-e-s': BubbleLanguages.fr,
    'verdi': BubbleLanguages.it,
    'giovani-verdi': BubbleLanguages.it,
    // bilingual logos and verda (Romansh) follow the UI language
};

/**
 * Language of the bubble that matches the logo.
 *
 * @param {string|null} logoType see LogoTypes
 * @param {string} uiLocale the language of the user interface
 * @returns {string} see BubbleLanguages
 */
export function bubbleLangForLogo(logoType, uiLocale) {
    if (logoType && logoLanguages[logoType]) {
        return logoLanguages[logoType];
    }

    const locale = (uiLocale || '').toLowerCase().slice(0, 2);

    if (locale === BubbleLanguages.fr || locale === BubbleLanguages.it) {
        return locale;
    }

    return BubbleLanguages.de;
}
