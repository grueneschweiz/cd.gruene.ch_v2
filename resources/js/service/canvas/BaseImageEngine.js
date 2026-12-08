import isEqual from "lodash/isEqual";
import EngineEvents from "./engines/EngineEvents";

/**
 * Shared part of all image engines.
 *
 * An image engine composes sub-engines (background, logo, bars, ...) that
 * draw onto one canvas. Subclasses define which sub-engines exist and in
 * which order they are drawn:
 *
 * - create the sub-engines in their constructor (after super(), never in a
 *   hook called by this constructor: subclass fields are initialized only
 *   after this constructor returned). Must set this._logoEngine and
 *   this._backgroundEngine.
 * - implement _drawSubEngines(forceRepaint)
 * - implement _foregroundEngine(): the draggable sub-engine with the text
 *   (bars, banner, ...). It competes with the background for the mouse.
 *
 * Subclasses must not redeclare the fields set by this constructor
 * (_events, _canvas, _context).
 */
export default class BaseImageEngine {
    /**
     * @type {HTMLCanvasElement}
     * @private
     */
    _canvas;
    /**
     * @type {CanvasRenderingContext2D}
     * @private
     */
    _context;
    /**
     * @type {EngineEvents}
     * @private
     */
    _events;

    /**
     * @type {HTMLImageElement}
     * @private
     */
    _logoImage;
    /**
     * @type {String<LogoTypes>}
     * @private
     */
    _logoType;
    /**
     * @type {String<StyleSetTypes>}
     * @private
     */
    _styleSet;
    /**
     * @type {String<Formats>}
     * @private
     */
    _format;
    /**
     * The canvas width minus the bleed
     * @type {number}
     * @private
     */
    _visibleWidth;
    /**
     * The canvas height minus the bleed
     * @type {number}
     * @private
     */
    _visibleHeight;
    /**
     * The canvas width including the bleed
     * @type {number}
     * @private
     */
    _canvasWidth;
    /**
     * The canvas height including the bleed
     * @type {number}
     * @private
     */
    _canvasHeight;
    /**
     * @type {String<BackgroundTypes>}
     * @private
     */
    _backgroundType;
    /**
     * @type {HTMLImageElement}
     * @private
     */
    _backgroundImage;
    /**
     * Relative zoom of the background image
     *
     * Must be between 0 and 1
     *
     * 0 = image covers the canvas (if big enough, else it is equal to 1)
     * 1 = image has its native resolution
     *
     * @type {number}
     * @private
     */
    _backgroundZoom;
    /**
     * @type {string}
     * @private
     */
    _backgroundWatermarkText;
    /**
     * @type {string}
     * @private
     */
    _copyrightText;
    /**
     * @type {Number<Alignments>}
     * @private
     */
    _alignment;
    /**
     * @type {number}
     * @private
     */
    _bleed;
    /**
     * Mouse position relative to the canvas
     *
     * @type {x: number, y: number}
     * @private
     */
    _mousePos;
    /**
     * @type {boolean}
     * @private
     */
    _dragging;
    /**
     * @param {boolean}
     * @private
     */
    _backgroundFocus;

    /**
     * Tracks if repaints are needed
     * @type {boolean}
     * @private
     */
    _dirty = false;
    /**
     * Position of the foreground block (bars, banner) relative to the canvas
     *
     * @type {{x0: number, y0: number, x1: number, y1: number}}
     * @private
     */
    _barPos;
    /**
     * @type {number}
     * @private
     */
    _borderWidth;
    /**
     * @param {boolean}
     * @private
     */
    _backgroundDragging;
    /**
     * The foreground (bars, banner) is being dragged
     *
     * @param {boolean}
     * @private
     */
    _barDragging;
    /**
     * The foreground (bars, banner) has the focus
     *
     * @param {boolean}
     * @private
     */
    _barFocus;
    /**
     * Preview dimensions
     *
     * @type {{width: number, height: number}}
     * @private
     */
    _previewDims;

    constructor() {
        this._events = new EngineEvents();

        this._canvas = document.createElement('canvas');
        this._context = this._canvas.getContext('2d');
        this._context.imageSmoothingEnabled = true;
        this._context.imageSmoothingQuality = 'high';

        this._events.on('_canvasWidth', w => this._canvas.width = w);
        this._events.on('_canvasHeight', h => this._canvas.height = h);

        this._events.on('_borderWidth', w => this._borderWidth = w);
        this._events.on('_barPos', p => this._barPos = p);
        this._events.on('_dragging', d => this._setDragging(d));
        this._events.on('_mousePos', () => this._setFocus());
        this._events.on('dirty', () => this._dirty = true);
    }

    set logoImage(image) {
        this._setProperty('_logoImage', image);
    }

    set logoType(logoType) {
        this._setProperty('_logoType', logoType);
    }

    set styleSet(styleSet) {
        this._setProperty('_styleSet', styleSet);
    }

    set format(format) {
        this._setProperty('_format', format);
    }

    set bleed(bleed) {
        this._setProperty('_bleed', bleed);
    }

    set visibleWidth(width) {
        this._setProperty('_canvasWidth', width + this._bleed * 2);
        this._setProperty('_visibleWidth', width);
    }

    set visibleHeight(height) {
        this._setProperty('_canvasHeight', height + this._bleed * 2);
        this._setProperty('_visibleHeight', height);
    }

    set backgroundType(type) {
        this._setProperty('_backgroundType', type);
    }

    set backgroundImage(image) {
        this._setProperty('_backgroundImage', image);
    }

    set backgroundZoom(zoom) {
        this._setProperty('_backgroundZoom', zoom);
    }

    set backgroundWatermarkText(text) {
        this._setProperty('_backgroundWatermarkText', text);
    }

    set copyrightText(text) {
        this._setProperty('_copyrightText', text);
    }

    set alignment(alignment) {
        this._setProperty('_alignment', alignment);
    }

    set mousePos(pos) {
        this._setProperty('_mousePos', pos);
    }

    set dragging(dragging) {
        this._setProperty('_dragging', dragging);
    }

    set previewDims(dims) {
        this._setProperty('_previewDims', dims);
    }

    draw(forceRepaint = false) {
        if (!this._dirty && !forceRepaint) {
            return this._canvas;
        }

        this._drawSubEngines(forceRepaint);

        this._dirty = false;

        return this._canvas;
    }

    getLogoWidth() {
        return this._logoEngine.getLogoWidth();
    }

    getBackgroundTouching() {
        return this._backgroundEngine.getTouching();
    }

    getBackgroundDraggable() {
        return this._backgroundEngine.getDraggable();
    }

    /**
     * Is the mouse over the foreground (bars, banner)?
     */
    getBarTouching() {
        return this._foregroundEngine().getTouching();
    }

    /**
     * Can the foreground (bars, banner) be dragged?
     */
    getBarDraggable() {
        return this._foregroundEngine().getDraggable();
    }

    getTextFitsImage() {
        return this._foregroundEngine().getTextFitsImage();
    }

    getScaleUpLimit() {
        return this._backgroundEngine.getScaleUpLimit();
    }

    needsRepaint() {
        return this._dirty;
    }

    /**
     * Draw all sub-engines in the right order onto this._canvas
     *
     * @param {boolean} forceRepaint
     * @protected
     */
    _drawSubEngines(forceRepaint) {
        throw new Error('_drawSubEngines() must be implemented.');
    }

    /**
     * The draggable sub-engine holding the text (bars, banner, ...)
     *
     * @returns {DraggableSubEngine}
     * @protected
     */
    _foregroundEngine() {
        throw new Error('_foregroundEngine() must be implemented.');
    }

    _setProperty(property, value, forcePropagate = false) {
        if (!(property in this)) {
            throw new Error(`Property '${property}' does not exist.`);
        }

        if (!forcePropagate && isEqual(this[property], value)) {
            return;
        }

        this[property] = value;
        this._events.trigger(property, value);
    }

    _setDragging(dragging) {
        if (!dragging) {
            this._setProperty('_backgroundDragging', false);
            this._setProperty('_barDragging', false);
            return;
        }

        if (this._foregroundEngine().getTouching() && !this._backgroundDragging) {
            this._setProperty('_barDragging', true);
            this._setProperty('_backgroundDragging', false);
            return;
        }

        if (this._backgroundEngine.getTouching() && !this._barDragging) {
            this._setProperty('_backgroundDragging', true);
            this._setProperty('_barDragging', false);
            return;
        }
    }

    _setFocus() {
        if (this._barDragging
            || (this._foregroundEngine().getTouching() && !this._backgroundDragging)
        ) {
            this._setProperty('_barFocus', true);
            this._setProperty('_backgroundFocus', false);
            return;
        }

        if (this._backgroundDragging
            || (this._backgroundEngine.getTouching() && !this._barDragging)
        ) {
            this._setProperty('_backgroundFocus', true);
            this._setProperty('_barFocus', false);
            return;
        }
    }
}
