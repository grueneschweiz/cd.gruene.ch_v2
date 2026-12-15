import DraggableSubEngine from "./DraggableSubEngine";
import BannerCampaign from "../elements/banner/BannerCampaign";
import BannerLayerCampaign from "../layers/banner/BannerLayerCampaign";
import {BannerText} from "../campaign/CampaignConstants";
import {bannerLimits, bubbleLayoutFor, logoRect} from "../misc/CampaignGeometry";
import {fitFontScale} from "../misc/TextLayout";

/**
 * The magenta banner of the campaign post.
 *
 * Shrinks the text (down to BannerText.minScale), if the banner doesn't fit
 * between the logo and the bubble, or a word is wider than the column. Triggers '_bannerGeometry', so the bubble
 * can follow the banner.
 */
export default class BannerEngine extends DraggableSubEngine {
    _campaignText;
    _candidateName;
    _candidateSubline;
    _bubble;
    _logoImage;
    _previewDims;
    _dragging;
    _focus;

    _scaleFits = true;
    _fitKey = null;
    _imageSizeKey = null;

    constructor(events, canvas, drawingContext) {
        super(events, canvas, drawingContext);

        this._events.on('_campaignText', value => this._setProperty('_campaignText', value));
        this._events.on('_candidateName', value => this._setProperty('_candidateName', value));
        this._events.on('_candidateSubline', value => this._setProperty('_candidateSubline', value));
        this._events.on('_bubble', value => this._setProperty('_bubble', value));
        this._events.on('_logoImage', value => this._setProperty('_logoImage', value));
        this._events.on('_barDragging', value => this._setProperty('_dragging', value));
        this._events.on('_barFocus', value => this._setProperty('_focus', value));
        this._events.on('_previewDims', value => this._setProperty('_previewDims', value));

        this._element = new BannerCampaign();
        this._layer = new BannerLayerCampaign(canvas, drawingContext);
    }

    draw(forceRepaint = false) {
        this._keepPositionOnResize();

        let changed = forceRepaint;
        changed = this._drawElement(changed);
        this._drawLayer(true);

        this._events.trigger('bannerEngineDrawn', changed);
    }

    getDraggable() {
        return this._layer.draggable;
    }

    getTouching() {
        this._layer.mousePos = this._mousePos;

        return this._layer.touching;
    }

    getTextFitsImage() {
        return this._scaleFits && this._element.fits;
    }

    /**
     * Why the text doesn't fit, so the user knows what to change:
     * 'word' (a word is wider than the banner), 'height' (the banner is
     * too high for the format), 'name', 'subline' or null if it fits.
     */
    getTextMisfit() {
        if (this._element.misfit === 'word') {
            return 'word';
        }

        if (!this._scaleFits) {
            return 'height';
        }

        return this._element.misfit;
    }

    _drawElement(forceRepaint = false) {
        const bubble = this._bubbleLayout();

        if (forceRepaint) {
            // e.g. the fonts were loaded: measure again
            this._element.clearMeasureCache();
            this._fitKey = null;
        }

        this._element.quote = this._campaignText;
        this._element.name = this._candidateName;
        this._element.subline = this._candidateSubline;
        this._element.imageWidth = this._visibleWidth;
        this._element.imageHeight = this._visibleHeight;
        this._element.bleed = this._bleed;
        this._element.bubble = bubble;
        this._element.markSelected = this.getTouching() && this._focus;
        this._element.markActive = this._dragging;
        this._element.previewDims = this._previewDims;

        this._fitScale(bubble);

        const repaint = this._element.isDirty() || forceRepaint;
        this._element.draw(repaint);

        this._events.trigger('bannerElementDrawn', repaint);

        return repaint;
    }

    _drawLayer(forceRepaint = false) {
        const layout = this._element.layout;
        const barPos = this._layer.boundingRect;

        this._layer.block = this._element.draw();
        this._layer.originX = layout.originX;
        this._layer.limits = this._limits(layout);
        this._layer.mousePos = this._mousePos;
        this._layer.dragging = this._dragging;
        this._layer.bleed = this._bleed;

        const repaint = this._layer.isDirty() || forceRepaint;
        this._layer.draw(repaint);

        this._events.trigger('_bannerGeometry', this._element.isEmpty ? null : {
            originX: layout.originX,
            originY: this._layer.originY,
            height: layout.height,
            overlap: layout.overlap,
        });

        const newBarPos = this._layer.boundingRect;
        if (JSON.stringify(barPos) !== JSON.stringify(newBarPos)) {
            this._events.trigger('_barPos', newBarPos);
        }

        this._events.trigger('bannerLayerDrawn', repaint);

        return repaint;
    }

    /**
     * Largest font scale, for which the banner fits between the logo and
     * the bubble. Only recomputed, if the inputs changed.
     */
    _fitScale(bubble) {
        const key = JSON.stringify([
            this._campaignText,
            this._candidateName,
            this._candidateSubline,
            this._visibleWidth,
            this._visibleHeight,
            this._bleed,
            this._bubble?.lang,
            bubble && [bubble.width, bubble.height],
            this._logoImage && [this._logoImage.width, this._logoImage.height],
        ]);

        if (key === this._fitKey) {
            return;
        }

        // a word wider than the column shrinks the text as well
        const fits = scale => {
            const layout = this._element.measure(scale);

            return !layout.height || (this._limits(layout).fits && !layout.overflow);
        };

        const {scale, fits: scaleFits} = fitFontScale(fits, {min: BannerText.minScale});

        this._element.scale = scale;
        this._scaleFits = scaleFits;
        this._fitKey = key;
    }

    _limits(layout) {
        return bannerLimits({
            width: this._visibleWidth,
            height: this._visibleHeight,
            bleed: this._bleed,
            banner: {originX: layout.originX, height: layout.height},
            logo: this._logoRect(),
            bubble: this._bubbleLayout(),
            overlap: layout.overlap,
        });
    }

    _bubbleLayout() {
        return bubbleLayoutFor(this._bubble, {
            width: this._visibleWidth,
            height: this._visibleHeight,
            bleed: this._bleed,
        });
    }

    _logoRect() {
        return logoRect({
            logoWidth: this._logoImage?.width,
            logoHeight: this._logoImage?.height,
            width: this._visibleWidth,
            bleed: this._bleed,
        });
    }

    /**
     * Keep the banner at the same relative position, if the image size
     * changed (e.g. while the user drags the format slider)
     */
    _keepPositionOnResize() {
        const key = `${this._visibleWidth}x${this._visibleHeight}+${this._bleed}`;

        if (key !== this._imageSizeKey) {
            this._layer.keepRelativePosition();
            this._imageSizeKey = key;
        }
    }
}
