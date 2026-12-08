import BaseImageEngine from "./BaseImageEngine";
import BackgroundEngine from "./engines/BackgroundEngine";
import LogoEngine from "./engines/LogoEngine";
import BarEngine from "./engines/BarEngine";
import ShadowEngine from "./engines/ShadowEngine";
import {BackgroundTypes, StyleSetTypes} from "./Constants";
import BorderEngine from "./engines/BorderEngine";
import CopyrightEngine from "./engines/CopyrightEngine";

/**
 * The engine of the image editor: background, bars, logo, border, shadows and
 * copyright. Its look is defined by the style set.
 */
export default class ImageEngine extends BaseImageEngine {
    /**
     * @type {[
     *   {
     *      type: String<BarTypes>,
     *      schema: Object<BarSchemes>,
     *      text: string,
     *      canvas: OffscreenCanvas|null,
     *      padding: number
     *   }
     * ]}
     * @private
     */
    _bars;
    /**
     * @type {boolean}
     * @private
     */
    _hasBars;
    /**
     * @type {boolean}
     * @private
     */
    _topShadow;
    /**
     * @type {boolean}
     * @private
     */
    _bottomShadow;
    /**
     * @type {boolean}
     * @private
     */
    _hasBorder;
    /**
     * Relative font size. Must be between 1 and 100
     *
     * @type {number}
     * @private
     */
    _fontSizePercent;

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
     * @type {BarEngine}
     * @private
     */
    _barEngine;
    /**
     * @type {ShadowEngine}
     * @private
     */
    _shadowEngine;
    /**
     * @type {BorderEngine}
     * @private
     */
    _borderEngine;
    /**
     * @type {CopyrightEngine}
     * @private
     */
    _copyrightEngine;

    constructor() {
        super();

        this._logoEngine = new LogoEngine(this._events, this._canvas, this._context);
        this._backgroundEngine = new BackgroundEngine(this._events, this._canvas, this._context);
        this._barEngine = new BarEngine(this._events, this._canvas, this._context);
        this._shadowEngine = new ShadowEngine(this._events, this._canvas, this._context);
        this._borderEngine = new BorderEngine(this._events, this._canvas, this._context);
        this._copyrightEngine = new CopyrightEngine(this._events, this._canvas, this._context);
    }

    set fontSizePercent(size) {
        this._setProperty('_fontSizePercent', size);
    }

    set bars(bars) {
        this._setProperty('_bars', bars, true);
        this._setProperty('_hasBars', !!this._bars.filter(bar => bar.text.length).length);
    }

    set topShadow(shadow) {
        this._setProperty('_topShadow', shadow);
    }

    set bottomShadow(shadow) {
        this._setProperty('_bottomShadow', shadow);
    }

    set hasBorder(hasBorder) {
        this._setProperty('_hasBorder', hasBorder);
    }

    _drawSubEngines(forceRepaint) {
        this._setProperty('_borderWidth', this._borderEngine.getBorderWidth());

        this._backgroundEngine.draw(forceRepaint);

        if (this._styleSet === StyleSetTypes.young) {
            this._shadowEngine.draw(forceRepaint);
        }

        if (this._styleSet === StyleSetTypes.green) {
            this._borderEngine.draw(forceRepaint);
        }

        if (this._hasBars) {
            this._barEngine.draw(forceRepaint);
        }

        if (this._styleSet !== StyleSetTypes.greenCentered) {
            this._logoEngine.draw(forceRepaint);
        }

        if (this._backgroundType === BackgroundTypes.image) {
            this._copyrightEngine.draw(forceRepaint);
        }
    }

    _foregroundEngine() {
        return this._barEngine;
    }
}
