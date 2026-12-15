import {Banner, BannerText, Bubble, BubbleShapes, Logo} from "../campaign/CampaignConstants";

/**
 * Pure geometry of the campaign post. No canvas involved.
 *
 * Coordinates:
 * - image: canvas pixels, including the bleed. The visible image starts at
 *   (bleed, bleed) and has the size width x height.
 * - banner frame: the unrotated banner block. Its origin (0, 0) is the top
 *   left corner of the block. It is placed on the image at
 *   (originX, originY) and rotated by Banner.angle (5° ccw) around it.
 */

/** sin of the (positive) rotation angle */
export const SIN = Math.sin(-Banner.angle);
/** cos of the rotation angle */
export const COS = Math.cos(Banner.angle);
/** tan of the (positive) rotation angle: the banner rises by TAN per pixel to the right */
export const TAN = SIN / COS;

/**
 * Banner frame -> image
 *
 * @param {{originX: number, originY: number}} banner
 * @param {number} u
 * @param {number} v
 * @returns {{x: number, y: number}}
 */
export function toImage({originX, originY}, u, v) {
    return {
        x: originX + u * COS + v * SIN,
        y: originY - u * SIN + v * COS,
    };
}

/**
 * Image -> banner frame
 *
 * @param {{originX: number, originY: number}} banner
 * @param {number} x
 * @param {number} y
 * @returns {{u: number, v: number}}
 */
export function toBanner({originX, originY}, x, y) {
    const dx = x - originX;
    const dy = y - originY;

    return {
        u: dx * COS - dy * SIN,
        v: dx * SIN + dy * COS,
    };
}

/**
 * Y of the upper or lower banner edge at the image x
 *
 * @param {{originX: number, originY: number, height: number}} banner
 * @param {number} x
 * @param {'top'|'bottom'} edge
 * @returns {number}
 */
export function rotatedEdgeY({originX, originY, height}, x, edge = 'top') {
    const top = originY - (x - originX) * TAN;

    return edge === 'top' ? top : top + height / COS;
}

/**
 * Vertical metrics of the banner in the banner frame
 *
 * @param {{
 *     width: number,
 *     scale: number,
 *     lineCount: number,
 *     hasName: boolean,
 *     hasSubline: boolean,
 *     nameLines?: number,
 *     nameLineSize?: number
 * }} params
 *     width: visible image width
 *     nameLines: lines of the name (0, 1 or 2), default: 1 if hasName
 *     nameLineSize: font size of a name on two lines, for the line pitch.
 *         Default: the name's full size.
 */
export function bannerMetrics({width, scale, lineCount, hasName, hasSubline, nameLines, nameLineSize}) {
    const fontSize = BannerText.quoteSizeFactor * width * scale;
    const pitch = BannerText.linePitch * fontSize;
    const first = BannerText.firstBaseline * fontSize;

    const quoteBaselines = Array.from({length: lineCount}, (_, i) => first + i * pitch);
    const lastQuoteBaseline = lineCount ? quoteBaselines[lineCount - 1] : null;

    const nameFontSize = fontSize * BannerText.nameSizeRatio;
    const sublineFontSize = nameFontSize * BannerText.sublineSizeRatio;

    let cursor = lastQuoteBaseline;
    const nameBaselines = [];
    let sublineBaseline = null;
    const nameLineCount = nameLines ?? (hasName ? 1 : 0);

    for (let i = 0; i < nameLineCount; i++) {
        if (i > 0) {
            cursor += BannerText.nameLinePitch * (nameLineSize ?? nameFontSize);
        } else {
            cursor = cursor === null ? first : cursor + BannerText.nameBaselineGap * fontSize;
        }
        nameBaselines.push(cursor);
    }

    const hasNameLine = nameBaselines.length > 0;

    if (hasSubline) {
        if (cursor === null) {
            sublineBaseline = first;
        } else if (hasNameLine) {
            sublineBaseline = cursor + BannerText.sublineBaselineGap * fontSize;
        } else {
            sublineBaseline = cursor + BannerText.nameBaselineGap * fontSize;
        }
        cursor = sublineBaseline;
    }

    const height = cursor === null ? 0 : cursor + BannerText.bottomPadding * fontSize;

    // distance from the lower banner edge to the lowest point of the quote
    const quoteClearance = lastQuoteBaseline === null
        ? height
        : height - lastQuoteBaseline - BannerText.descender * fontSize;

    return {
        fontSize,
        pitch,
        quoteBaselines,
        nameFontSize,
        /** first baseline of the name, or null */
        nameBaseline: nameBaselines[0] ?? null,
        nameBaselines,
        /** font size the pitch of a name on two lines was laid out for */
        nameLineSize: nameLineSize ?? nameFontSize,
        sublineFontSize,
        sublineBaseline,
        height,
        quoteClearance,
    };
}

/**
 * Horizontal extent of the banner block
 *
 * The block overlaps the canvas (bleed included) on both sides, also after
 * the rotation.
 *
 * @param {{width: number, bleed: number, height: number}} params
 * @returns {{originX: number, blockWidth: number}}
 */
export function bannerExtent({width, bleed, height}) {
    const overscan = Banner.overscanFactor * width;
    // the lower left corner moves right by height * SIN when rotated
    const originX = -(height * SIN + overscan);
    // the upper right corner must reach beyond the canvas
    const blockWidth = Math.ceil((width + 2 * bleed + overscan - originX) / COS);

    return {originX, blockWidth};
}

/**
 * Logo rectangle in image coordinates (logo in the top left corner)
 *
 * @param {{logoWidth: number, logoHeight: number, width: number, bleed: number}} params
 * @returns {{x0: number, y0: number, x1: number, y1: number}|null}
 */
export function logoRect({logoWidth, logoHeight, width, bleed}) {
    if (!logoWidth || !logoHeight) {
        return null;
    }

    const margin = Logo.marginFactor * width;
    const x0 = bleed + margin;
    const y0 = bleed + margin;

    return {x0, y0, x1: x0 + logoWidth, y1: y0 + logoHeight};
}

/**
 * Size and horizontal position of the bubble (lower right corner)
 *
 * @param {{width: number, height: number, bleed: number, shape: {tipX: number, left: number[]}, aspect: number}} params
 *     aspect: height / width of the bubble image
 */
export function bubbleLayout({width, height, bleed, shape, aspect}) {
    const bubbleWidth = Bubble.widthFactor * width;
    const bubbleHeight = bubbleWidth * aspect;
    const x = bleed + width - Bubble.rightMarginFactor * width - bubbleWidth;

    return {
        x,
        width: bubbleWidth,
        height: bubbleHeight,
        tipX: x + shape.tipX * bubbleWidth,
        shape,
        maxY: bleed + height - Bubble.bottomMarginFactor * width - bubbleHeight,
        minY: bleed,
    };
}

/**
 * Layout of the bubble chosen in the UI, or null if there is none
 *
 * @param {{image: HTMLImageElement, lang: string}|null} bubble see BubbleLanguages
 * @param {{width: number, height: number, bleed: number}} image
 */
export function bubbleLayoutFor(bubble, {width, height, bleed}) {
    const image = bubble?.image;

    if (!image || !image.width || !image.height || !BubbleShapes[bubble.lang] || !width) {
        return null;
    }

    return bubbleLayout({width, height, bleed, shape: BubbleShapes[bubble.lang], aspect: image.height / image.width});
}

/**
 * How far the tail tip reaches into the banner (measured vertically from
 * the lower banner edge). Never so far, that it touches the quote.
 *
 * @param {{height: number}} bubble
 * @param {{quoteClearance: number, fontSize: number}} metrics
 * @returns {number}
 */
export function bubbleOverlap(bubble, metrics) {
    const nominal = Bubble.overlap * bubble.height;
    const available = metrics.quoteClearance - Bubble.quoteGap * metrics.fontSize;

    return Math.max(0, Math.min(nominal, available));
}

/**
 * Top of the bubble: the tail tip overlaps the lower banner edge
 *
 * @param {{tipX: number, minY: number, maxY: number}} bubble
 * @param {{originX: number, originY: number, height: number}} banner
 * @param {number} overlap
 * @returns {number}
 */
export function bubbleY(bubble, banner, overlap) {
    const y = rotatedEdgeY(banner, bubble.tipX, 'bottom') - overlap;

    return Math.min(Math.max(y, bubble.minY), bubble.maxY);
}

/**
 * Range of the banner's originY: below the logo, above the image bottom and
 * leaving room for the bubble. Its lower left corner stays in the lowest
 * quarter of the image (Banner.maxLiftFactor). If the limits conflict, the
 * lower one wins (clampBannerY).
 *
 * @param {{
 *     width: number,
 *     height: number,
 *     bleed: number,
 *     banner: {originX: number, height: number},
 *     logo: {x0: number, y0: number, x1: number, y1: number}|null,
 *     bubble: {tipX: number, height: number}|null,
 *     overlap: number
 * }} params
 * @returns {{top: number, bottom: number, fits: boolean}}
 */
export function bannerLimits({width, height, bleed, banner, logo, bubble, overlap = 0}) {
    const {originX} = banner;
    const bannerHeight = banner.height / COS; // vertical thickness

    // the highest point of the banner is at the right image edge
    let top = bleed + Banner.topMarginFactor * width + (bleed + width - originX) * TAN;

    if (logo) {
        // the upper edge is highest above the logo at its right end
        const belowLogo = logo.y1 + Banner.logoGapFactor * width + (logo.x1 - originX) * TAN;
        top = Math.max(top, belowLogo);
    }

    // the lowest visible point of the banner is at the left image edge
    const imageBottom = bleed + height;
    let bottom = imageBottom - Banner.bottomMarginFactor * width
        - bannerHeight + (bleed - originX) * TAN;

    if (bubble) {
        const bubbleBottom = imageBottom - Bubble.bottomMarginFactor * width;
        const edgeAtTip = bubbleBottom - bubble.height + overlap; // lower banner edge at tipX
        bottom = Math.min(bottom, edgeAtTip - bannerHeight + (bubble.tipX - originX) * TAN);
    }

    // the content fits, if there is room between the logo and the bubble
    const fits = top <= bottom;

    // the lower left corner may be lifted into the lowest quarter only. A
    // user preference, not a layout need: it doesn't affect fits.
    const lowestLift = imageBottom - Banner.maxLiftFactor * height
        - bannerHeight - (originX - bleed) * TAN;
    top = Math.max(top, lowestLift);

    return {top, bottom, fits};
}

/**
 * Clamp the banner's originY into its limits. If the banner is too high
 * for the limits, the lower limit wins (the banner stays inside the image).
 *
 * @param {number} y
 * @param {{top: number, bottom: number}} limits
 * @returns {number}
 */
export function clampBannerY(y, {top, bottom}) {
    return Math.min(Math.max(y, top), bottom);
}

/**
 * Leftmost x of the bubble at the given depth below its top (see
 * BubbleShapes.left). Infinity above the bubble.
 */
function bubbleLeftAt(bubble, depth) {
    if (depth < 0) {
        return Infinity;
    }

    const profile = bubble.shape.left;
    const band = Math.min(profile.length - 1, Math.floor(depth / bubble.height * profile.length));

    return bubble.x + profile[band] * bubble.width;
}

/**
 * Max width of a text line, so it doesn't run into the bubble.
 *
 * The bubble follows the banner, so their relative position is constant
 * (originY cancels out and is set to 0).
 *
 * @param {{
 *     originX: number,
 *     bannerHeight: number,
 *     baseline: number,
 *     capHeight: number,
 *     startU: number,
 *     maxWidth: number,
 *     bubble: object|null,
 *     overlap: number,
 *     gap: number
 * }} params
 * @returns {number}
 */
export function lineWidthBesideBubble({originX, bannerHeight, baseline, capHeight, startU, maxWidth, bubble, overlap, gap}) {
    if (!bubble) {
        return maxWidth;
    }

    const banner = {originX, originY: 0, height: bannerHeight};
    const bubbleTop = rotatedEdgeY(banner, bubble.tipX, 'bottom') - overlap;

    const collides = (u, v) => {
        const {x, y} = toImage(banner, u, v);
        const depth = y + gap - bubbleTop;

        return x + gap >= bubbleLeftAt(bubble, depth);
    };

    const steps = 200;
    const step = maxWidth / steps;

    for (let i = 1; i <= steps; i++) {
        const u = startU + i * step;

        if (collides(u, baseline) || collides(u, baseline - capHeight)) {
            return Math.max(0, (i - 1) * step);
        }
    }

    return maxWidth;
}

/**
 * Complete horizontal and vertical layout of the banner block for one scale.
 *
 * @param {{
 *     width: number,
 *     bleed: number,
 *     scale: number,
 *     lineCount: number,
 *     hasName: boolean,
 *     hasSubline: boolean,
 *     nameLines?: number,
 *     nameLineSize?: number,
 *     bubble: object|null
 * }} params
 *     bubble: see bubbleLayout()
 *     nameLines, nameLineSize: see bannerMetrics()
 */
export function bannerLayout({width, bleed, scale, lineCount, hasName, hasSubline, nameLines, nameLineSize, bubble}) {
    const metrics = bannerMetrics({width, scale, lineCount, hasName, hasSubline, nameLines, nameLineSize});
    const {originX, blockWidth} = bannerExtent({width, bleed, height: metrics.height});

    const firstBaseline = metrics.quoteBaselines[0] ?? metrics.nameBaseline ?? metrics.sublineBaseline ?? 0;

    // text starts at the same u on all lines: the first line is inset by
    // insetFactor, the following lines move right with the rotation.
    const startU = (bleed + BannerText.insetFactor * width - originX - firstBaseline * SIN) / COS;
    const textWidth = BannerText.widthFactor * width;

    const overlap = bubble ? bubbleOverlap(bubble, metrics) : 0;
    const gap = Bubble.nameGapFactor * width;

    const besideBubble = (baseline, fontSize) => baseline === null ? textWidth : lineWidthBesideBubble({
        originX,
        bannerHeight: metrics.height,
        baseline,
        capHeight: fontSize * BannerText.capHeight,
        startU,
        maxWidth: textWidth,
        bubble,
        overlap,
        gap,
    });

    return {
        ...metrics,
        originX,
        blockWidth,
        startU,
        textWidth,
        overlap,
        nameWidth: besideBubble(metrics.nameBaseline, metrics.nameFontSize),
        /** max width of each name line */
        nameWidths: metrics.nameBaselines.map(baseline => besideBubble(baseline, metrics.nameFontSize)),
        sublineWidth: besideBubble(metrics.sublineBaseline, metrics.sublineFontSize),
    };
}
