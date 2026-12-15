/**
 * Layout of the campaign post ("Wahlkampf-Post").
 *
 * Measured on the reference docs/CDtool_WK_final.jpg (4500 x 5625 px, 4:5)
 * and calibrated by overlaying a rendered post. Unless stated otherwise, the factors are relative to the visible image
 * width (W) or to the font size of the quote at full scale (f).
 */

/**
 * Text of the banner. All vertical distances are measured in the rotated
 * banner frame.
 */
export const BannerText = {
    /** Font of the quote */
    quoteFont: 'SanukRegular',
    /** Font of the name (always upper case) */
    nameFont: 'SanukBold',
    /** Font of the subline (always upper case) */
    sublineFont: 'SanukLight',
    /** Font size of the quote: f = quoteSizeFactor * W */
    quoteSizeFactor: 0.0492,
    /** Distance between two baselines of the quote, relative to f */
    linePitch: 1.195,
    /** Distance from the banner top to the first baseline, relative to f */
    firstBaseline: 1.719,
    /** Distance from the last quote baseline to the name baseline, relative to f */
    nameBaselineGap: 2.431,
    /** Font size of the name, relative to f */
    nameSizeRatio: 1.0,
    /** Font size of the subline, relative to the font size of the name */
    sublineSizeRatio: 0.6,
    /** Distance from the name baseline to the subline baseline, relative to f */
    sublineBaselineGap: 0.85,
    /** Distance from the last baseline to the banner bottom, relative to f */
    bottomPadding: 1.067,
    /** Horizontal distance from the left image edge to the first line, relative to W */
    insetFactor: 0.0612,
    /** Width of the text column in the banner frame, relative to W */
    widthFactor: 0.853,
    /** Descender of SanukRegular, relative to the font size */
    descender: 0.22,
    /** Cap height of SanukBold, relative to the font size */
    capHeight: 0.733,
    /**
     * Do not justify a line if the word gaps would grow larger than this
     * factor times the width of a regular space.
     */
    maxGapFactor: 4,
    /** The quote shrinks down to this scale, if the banner does not fit */
    minScale: 0.75,
    /** A name without a space shrinks down to this fraction of its size */
    minNameScale: 0.4,
    /**
     * A name that would have to shrink below this fraction of its size on
     * one line is set on two lines instead (if it has a space).
     */
    nameBreakScale: 0.8,
    /** A name on two lines shrinks down to this fraction of its size */
    minNameScaleTwoLines: 0.6,
    /**
     * Distance between the baselines of a name on two lines, relative to
     * the name's font size. Leaves room for umlauts on capitals.
     */
    nameLinePitch: 1.15,
    /**
     * The subline shrinks down to this fraction of its unscaled size (not
     * of the size after the quote shrank), so it stays legible: about
     * 26 px on a 1080 px wide image.
     */
    minSublineScale: 0.8,
};

/**
 * The banner itself.
 */
export const Banner = {
    color: '#e10078',
    textColor: '#ffffff',
    /** 5 degrees ccw. Same as RotationAngle in ../Constants.js */
    angle: -0.0872664626,
    /** Additional overlap beyond the canvas edges, relative to W */
    overscanFactor: 0.02,
    /** Min distance of the lowest banner point to the image bottom, relative to W */
    bottomMarginFactor: 0.03,
    /** Min distance of the highest banner point to the image top, relative to W */
    topMarginFactor: 0.03,
    /** Max height of the banner's lower left corner above the image bottom, relative to H */
    maxLiftFactor: 0.25,
    /** Min gap between the logo and the banner, relative to W */
    logoGapFactor: 0.035,
};

/**
 * The white logo in the top left corner.
 */
export const Logo = {
    /** Distance from the image edges, relative to W */
    marginFactor: 0.035,
};

/**
 * The "GRÜNE WÄHLEN" bubble in the lower right corner.
 */
export const Bubble = {
    /** Width of the bubble, relative to W */
    widthFactor: 0.435,
    /** Distance to the right image edge, relative to W */
    rightMarginFactor: 0.034,
    /** Min distance to the lower image edge, relative to W */
    bottomMarginFactor: 0.03,
    /**
     * How far the tip of the tail reaches above the lower banner edge,
     * relative to the bubble height.
     */
    overlap: 0.43,
    /** Min gap between the tip of the tail and the quote, relative to f */
    quoteGap: 0.15,
    /** Min gap between the name and the bubble, relative to W */
    nameGapFactor: 0.02,
};

export const BubbleLanguages = {
    de: 'de',
    fr: 'fr',
    it: 'it',
};

/**
 * Shape of the bubble images.
 *
 * tipX: x of the tail tip, relative to the bubble width
 * left: leftmost x of the bubble within each 5% band of its height (from
 *       the top), relative to the bubble width. The bubble consists of a
 *       tail, a narrower upper box and a wider lower box.
 *
 * The aspect ratio is taken from the image itself.
 */
export const BubbleShapes = {
    [BubbleLanguages.de]: {
        tipX: 0.393,
        left: [0.369, 0.355, 0.342, 0.32, 0.225, 0.226, 0.228, 0.23, 0.233, 0.235, 0.119, 0, 0, 0.002, 0.005, 0.007, 0.01, 0.012, 0.015, 0.017],
    },
    [BubbleLanguages.fr]: {
        tipX: 0.4,
        left: [0.374, 0.36, 0.346, 0.327, 0.241, 0.242, 0.245, 0.247, 0.25, 0.252, 0.119, 0, 0, 0.003, 0.005, 0.008, 0.01, 0.013, 0.016, 0.018],
    },
    [BubbleLanguages.it]: {
        tipX: 0.455,
        left: [0.426, 0.41, 0.394, 0.371, 0.275, 0.275, 0.278, 0.281, 0.284, 0.287, 0.135, 0, 0, 0.003, 0.006, 0.009, 0.012, 0.015, 0.018, 0.021],
    },
};

export const BubbleImageUrls = {
    [BubbleLanguages.de]: '/images/bubbles/bubble-gruene-waehlen-de.png',
    [BubbleLanguages.fr]: '/images/bubbles/bubble-gruene-waehlen-fr.png',
    [BubbleLanguages.it]: '/images/bubbles/bubble-gruene-waehlen-it.png',
};

/**
 * The photo credit runs along the left edge.
 */
export const Credit = {
    /** Same as BorderWidthFactor in ../Constants.js: the credit's font size derives from it */
    sizeFactor: 0.0175,
};

/** Max length of the quote as typed by the user */
export const MaxQuoteLength = 180;

/**
 * Max length of the subline. Fits beside the bubble at the subline's
 * minimum size (BannerText.minSublineScale).
 */
export const MaxSublineLength = 38;
