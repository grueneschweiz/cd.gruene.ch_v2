/**
 * Formats of the campaign post and the rules of the custom format.
 *
 * Pure functions only: the format selection (MCampaignFormat) and the tests
 * use them.
 */

/** Tallest allowed ratio (width / height) */
export const MinRatio = 9 / 21;

/** Widest allowed ratio (width / height) */
export const MaxRatio = 4 / 3;

/** Min length of the short side of a custom format in px */
export const MinSide = 600;

/** Max length of the long side of a custom format in px */
export const MaxSide = 4000;

/** Width of a format chosen with the slider in px */
export const SliderWidth = 1080;

/** Snap to a ratio, if the slider is this close to it (fraction of the track) */
export const SnapDistance = 0.02;

/** Ratios the slider snaps to. The label is null, if there is no room for it. */
export const SnapPoints = [
    {ratio: 9 / 21, label: '9:21'},
    {ratio: 9 / 16, label: '9:16'},
    {ratio: 3 / 4, label: null},
    {ratio: 4 / 5, label: '4:5'},
    {ratio: 1, label: '1:1'},
    {ratio: 4 / 3, label: '4:3'},
];

/** Id of the custom format */
export const CustomFormatId = 'customScreen';

/**
 * The format tiles, in their order. The ids are ImageSizeIds, the keys
 * point to the translations (images.campaign.formats.<key>).
 */
export const CampaignFormats = [
    {id: 'instaPost', key: 'post', width: 1080, height: 1350},
    {id: 'instaPortrait', key: 'portrait', width: 1080, height: 1440},
    {id: 'instaStory', key: 'story', width: 1080, height: 1920},
    {id: 'square', key: 'square', width: 1080, height: 1080},
    {id: CustomFormatId, key: 'custom', width: null, height: null},
];

const lnMin = Math.log(MinRatio);
const lnMax = Math.log(MaxRatio);

/**
 * Slider position (0: tallest, 1: widest) to ratio. Logarithmic, so equally
 * tall and equally wide steps feel the same.
 *
 * @param {number} t
 * @returns {number}
 */
export function sliderToRatio(t) {
    const clamped = Math.min(1, Math.max(0, t));

    return Math.exp(lnMin + clamped * (lnMax - lnMin));
}

/**
 * Ratio to slider position (0 … 1). Inverse of sliderToRatio.
 *
 * @param {number} ratio
 * @returns {number}
 */
export function ratioToSlider(ratio) {
    const t = (Math.log(ratio) - lnMin) / (lnMax - lnMin);

    return Math.min(1, Math.max(0, t));
}

/**
 * Snap the slider position to the nearest snap point, if it's close enough.
 *
 * @param {number} t
 * @returns {number}
 */
export function snapSlider(t) {
    let best = t;
    let bestDistance = SnapDistance;

    for (const point of SnapPoints) {
        const pointT = ratioToSlider(point.ratio);
        const distance = Math.abs(pointT - t);

        if (distance <= bestDistance) {
            best = pointT;
            bestDistance = distance;
        }
    }

    return best;
}

/**
 * Pixel size for a ratio chosen with the slider.
 *
 * @param {number} ratio
 * @returns {{width: number, height: number}}
 */
export function sizeForRatio(ratio) {
    return {
        width: SliderWidth,
        height: Math.round(SliderWidth / ratio),
    };
}

/**
 * Check a custom size.
 *
 * Error codes: 'invalid' (not a positive integer), 'tooSmall', 'tooLarge',
 * 'tooTall', 'tooWide'. Rounding to whole pixels is tolerated at the ratio
 * limits.
 *
 * @param {number} width
 * @param {number} height
 * @returns {string|null} error code, null if the size is valid
 */
export function validateSize(width, height) {
    const isPositiveInt = value => Number.isInteger(value) && value > 0;

    if (!isPositiveInt(width) || !isPositiveInt(height)) {
        return 'invalid';
    }

    if (Math.min(width, height) < MinSide) {
        return 'tooSmall';
    }

    if (Math.max(width, height) > MaxSide) {
        return 'tooLarge';
    }

    // half a pixel of tolerance on the height
    if (width / (height - 0.5) < MinRatio) {
        return 'tooTall';
    }

    if (width / (height + 0.5) > MaxRatio) {
        return 'tooWide';
    }

    return null;
}

/** Ratios with their usual names */
const NamedRatios = [[9, 21], [9, 16], [3, 4], [4, 5], [1, 1], [4, 3], [16, 9]];

/**
 * Human readable ratio, e.g. '4:5' or '2:3': a named ratio or the simplest
 * fraction within 0.5 % of the ratio (denominator up to 21), else a decimal ratio.
 *
 * @param {number} width
 * @param {number} height
 * @returns {string}
 */
export function ratioLabel(width, height) {
    const ratio = width / height;

    // the usual names first: 9:21, not 3:7
    const named = NamedRatios.find(([w, h]) => Math.abs(w / h - ratio) <= 0.005 * ratio);
    if (named) {
        return `${named[0]}:${named[1]}`;
    }

    for (let denominator = 1; denominator <= 21; denominator++) {
        const numerator = Math.round(ratio * denominator);

        if (numerator > 0 && Math.abs(numerator / denominator - ratio) <= 0.005 * ratio) {
            return `${numerator}:${denominator}`;
        }
    }

    return ratio >= 1
        ? `${Math.round(ratio * 100) / 100}:1`
        : `1:${Math.round(100 / ratio) / 100}`;
}
