import BaseImageEngine from "./BaseImageEngine";
import BackgroundEngine from "./engines/BackgroundEngine";
import BackgroundPortrait from "./elements/background/BackgroundPortrait";
import CopyrightLayerCampaign from "./layers/CopyrightLayerCampaign";
import LogoEngine from "./engines/LogoEngine";
import BannerEngine from "./engines/BannerEngine";
import BubbleEngine from "./engines/BubbleEngine";
import CopyrightEngine from "./engines/CopyrightEngine";
import LogoLayerCampaign from "./layers/logo/LogoLayerCampaign";
import {BackgroundTypes} from "./Constants";
import {Credit} from "./campaign/CampaignConstants";

/**
 * The engine of the campaign post ("Wahlkampf-Post"): photo, white logo in
 * the top left corner, a rotated magenta banner with a quote and the
 * candidate's name, and an optional speech bubble.
 *
 * The layout doesn't depend on a style set. See campaign/CampaignConstants.js
 */
export default class CampaignImageEngine extends BaseImageEngine {
    /**
     * The quote, including the guillemets
     *
     * @type {string}
     * @private
     */
    _campaignText;
    /**
     * @type {string}
     * @private
     */
    _candidateName;
    /**
     * @type {string}
     * @private
     */
    _candidateSubline;
    /**
     * The bubble image and its language (see BubbleLanguages) or null
     *
     * @type {{image: HTMLImageElement, lang: string}|null}
     * @private
     */
    _bubble;
    /**
     * @type {LogoEngine}
     * @private
     */
    _logoEngine;
    /**
     * @type {BackgroundEngine}
     * @private
     */
    _backgroundEngine;
    /**
     * @type {BannerEngine}
     * @private
     */
    _bannerEngine;
    /**
     * @type {BubbleEngine}
     * @private
     */
    _bubbleEngine;
    /**
     * @type {CopyrightEngine}
     * @private
     */
    _copyrightEngine;

    constructor() {
        super();

        this._logoEngine = new LogoEngine(
            this._events,
            this._canvas,
            this._context,
            (canvas, context) => new LogoLayerCampaign(canvas, context)
        );
        this._backgroundEngine = new BackgroundEngine(this._events, this._canvas, this._context, BackgroundPortrait);
        this._bannerEngine = new BannerEngine(this._events, this._canvas, this._context);
        this._bubbleEngine = new BubbleEngine(this._events, this._canvas, this._context);
        // the photo credit sits in the top right corner, opposite the logo
        this._copyrightEngine = new CopyrightEngine(this._events, this._canvas, this._context, CopyrightLayerCampaign);
    }

    set campaignText(text) {
        this._setProperty('_campaignText', text || '');
    }

    set candidateName(name) {
        this._setProperty('_candidateName', name || '');
    }

    set candidateSubline(subline) {
        this._setProperty('_candidateSubline', subline || '');
    }

    /**
     * @param {{image: HTMLImageElement, lang: string}|null} bubble
     */
    set bubble(bubble) {
        this._setProperty('_bubble', bubble || null);
    }

    /**
     * The layout has a fixed alignment
     */
    set alignment(alignment) {
        // ignored
    }

    _drawSubEngines(forceRepaint) {
        // the copyright's font size derives from the border width
        this._setProperty('_borderWidth', Credit.sizeFactor * (this._visibleWidth || 0));

        this._backgroundEngine.draw(forceRepaint);
        this._bannerEngine.draw(forceRepaint);

        if (this._bubble) {
            this._bubbleEngine.draw(forceRepaint);
        }

        this._logoEngine.draw(forceRepaint);

        if (this._backgroundType === BackgroundTypes.image) {
            this._copyrightEngine.draw(forceRepaint);
        }
    }

    /**
     * @see BannerEngine.getTextMisfit()
     */
    getTextMisfit() {
        return this._bannerEngine.getTextMisfit();
    }

    _foregroundEngine() {
        return this._bannerEngine;
    }
}
