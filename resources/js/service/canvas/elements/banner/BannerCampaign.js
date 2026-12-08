import DrawBase from "../../misc/DrawBase";
import * as MarkHelper from "../../misc/MarkHelper";
import {Banner, BannerText} from "../../campaign/CampaignConstants";
import {MarkWidth} from "../../Constants";
import {bannerLayout} from "../../misc/CampaignGeometry";
import {fitSingleLine, layoutJustified} from "../../misc/TextLayout";

/**
 * Words are measured once at this font size and scaled linearly.
 *
 * @type {number}
 */
const referenceFontSize = 100;

/**
 * The magenta banner of the campaign post: a justified quote, the name and
 * an optional subline. Drawn unrotated: the layer rotates it.
 *
 * The block is wider than the image, so it covers the image after the
 * rotation. See CampaignGeometry.bannerLayout() for the measures.
 */
export default class BannerCampaign extends DrawBase {
    constructor() {
        super();

        this._quote = '';
        this._name = '';
        this._subline = '';
        this._scale = 1;
        this._imageWidth = 0;
        this._bleed = 0;
        this._bubble = null;
        this._markSelected = false;
        this._markActive = false;
        this._previewDims = null;
        this._imageHeight = 0;

        this._layout = null;
        this._fits = true;
        this._wordWidths = new Map();
    }

    /**
     * The quote, including the guillemets
     */
    set quote(text) {
        this._setProperty('_quote', text || '');
    }

    set name(text) {
        this._setProperty('_name', (text || '').trim().toLocaleUpperCase());
    }

    set subline(text) {
        this._setProperty('_subline', (text || '').trim().toLocaleUpperCase());
    }

    /**
     * Font scale (auto-shrink), 1 = full size
     */
    set scale(scale) {
        this._setProperty('_scale', scale);
    }

    set imageWidth(width) {
        this._setProperty('_imageWidth', width);
    }

    set imageHeight(height) {
        this._setProperty('_imageHeight', height);
    }

    set bleed(bleed) {
        this._setProperty('_bleed', bleed);
    }

    /**
     * Layout of the bubble (see CampaignGeometry.bubbleLayout()) or null.
     * The name and the subline make room for it.
     */
    set bubble(bubble) {
        this._setProperty('_bubble', bubble);
    }

    set markSelected(value) {
        this._setProperty('_markSelected', value);
    }

    set markActive(value) {
        this._setProperty('_markActive', value);
    }

    set previewDims(dims) {
        this._setProperty('_previewDims', dims);
    }

    /**
     * Layout of the last drawing (see measure())
     */
    get layout() {
        return this._layout;
    }

    /**
     * Did the text fit into the banner at the last drawing? False, if a word
     * is wider than the banner or the name or the subline had to be shrunk
     * too much.
     */
    get fits() {
        return this._fits;
    }

    get isEmpty() {
        return !this._quote && !this._name && !this._subline;
    }

    /**
     * Forget the measured words, e.g. after the fonts were loaded.
     */
    clearMeasureCache() {
        this._wordWidths.clear();
        this._dirty = true;
    }

    /**
     * Layout of the banner at the given scale, without drawing it.
     *
     * @param {number} scale
     */
    measure(scale) {
        const fontSize = BannerText.quoteSizeFactor * this._imageWidth * scale;
        const textWidth = BannerText.widthFactor * this._imageWidth;

        const text = layoutJustified(
            this._quote,
            textWidth,
            word => this._measureWord(word) * fontSize / referenceFontSize,
            {maxGapFactor: BannerText.maxGapFactor}
        );

        const geometry = bannerLayout({
            width: this._imageWidth,
            bleed: this._bleed,
            scale,
            lineCount: text.lines.length,
            hasName: !!this._name,
            hasSubline: !!this._subline,
            bubble: this._bubble,
        });

        return {
            ...geometry,
            lines: text.lines,
            overflow: text.overflow,
        };
    }

    _draw() {
        const layout = this.measure(this._scale);
        this._layout = layout;

        if (this.isEmpty || !layout.height) {
            this._canvas.width = 0;
            this._canvas.height = 0;
            this._fits = true;
            return;
        }

        this._canvas.width = layout.blockWidth;
        this._canvas.height = Math.ceil(layout.height);

        this._context.fillStyle = Banner.color;
        this._context.fillRect(0, 0, this._canvas.width, this._canvas.height);

        this._context.fillStyle = Banner.textColor;
        this._context.textAlign = 'left';
        this._context.textBaseline = 'alphabetic';

        this._drawQuote(layout);
        const nameFits = this._drawSingleLine(this._name, BannerText.nameFont, layout.nameBaseline, layout.nameFontSize, layout.nameWidth, layout.startU,
            layout.nameFontSize * BannerText.minNameScale);
        const sublineFits = this._drawSingleLine(this._subline, BannerText.sublineFont, layout.sublineBaseline, layout.sublineFontSize, layout.sublineWidth, layout.startU,
            this._minSublineSize(layout.sublineFontSize));

        this._fits = !layout.overflow && nameFits && sublineFits;

        if (this._markSelected) {
            this._drawSelectedMark();
        }
    }

    _drawQuote(layout) {
        this._context.font = this._font(BannerText.quoteFont, layout.fontSize);

        layout.lines.forEach((line, index) => {
            const y = layout.quoteBaselines[index];

            line.words.forEach(word => {
                this._context.fillText(word.text, layout.startU + word.x, y);
            });
        });
    }

    /**
     * Relative to the unscaled subline size, so the subline stays legible
     * if the quote shrank. Never larger than the subline itself.
     */
    _minSublineSize(sublineFontSize) {
        const unscaled = BannerText.quoteSizeFactor * this._imageWidth * BannerText.sublineSizeRatio;

        return Math.min(sublineFontSize, unscaled * BannerText.minSublineScale);
    }

    /**
     * Draw the name or the subline. It shrinks to fit the given width.
     *
     * @returns {boolean} fits
     */
    _drawSingleLine(text, font, baseline, maxSize, maxWidth, x, minSize) {
        if (!text || baseline === null) {
            return true;
        }

        const measureAt = (str, size) => {
            this._context.font = this._font(font, size);
            return this._context.measureText(str).width;
        };

        const {size, fits} = fitSingleLine(text, maxWidth, measureAt, {
            maxSize,
            minSize,
        });

        this._context.font = this._font(font, size);
        this._context.fillText(text, x, baseline);

        return fits;
    }

    _measureWord(word) {
        if (!this._wordWidths.has(word)) {
            this._context.font = this._font(BannerText.quoteFont, referenceFontSize);
            this._wordWidths.set(word, this._context.measureText(word).width);
        }

        return this._wordWidths.get(word);
    }

    _font(family, size) {
        return `${size}px ${family}`;
    }

    _drawSelectedMark() {
        this._context.fillStyle = MarkHelper.getMarkBackgroundColor(this._markActive);
        this._context.fillRect(0, 0, this._canvas.width, this._canvas.height);

        const lineWidth = this._previewDims
            ? MarkHelper.getMarkLineWidth(this._previewDims, {width: this._imageWidth, height: this._imageHeight})
            : MarkWidth;

        this._context.lineWidth = lineWidth;
        this._context.strokeStyle = MarkHelper.getMarkColor(this._markActive);
        this._context.strokeRect(
            lineWidth / 2,
            lineWidth / 2,
            this._canvas.width - lineWidth,
            this._canvas.height - lineWidth
        );
    }
}
