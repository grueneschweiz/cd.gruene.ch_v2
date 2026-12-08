import BarLayer from "../bar/BarLayer";
import {Banner} from "../../campaign/CampaignConstants";
import {clampBannerY, COS, SIN, toBanner} from "../../misc/CampaignGeometry";

/**
 * Places the rotated campaign banner. It can be dragged vertically within
 * the limits computed by the BannerEngine (below the logo, above the
 * bubble).
 *
 * this._y is the y of the block's origin (its upper left corner before the
 * rotation). It starts at +Infinity, so the banner starts at its lowest
 * position.
 */
export default class BannerLayerCampaign extends BarLayer {
    constructor(canvas, context) {
        super(canvas, context);

        this._y = Number.POSITIVE_INFINITY;
        this._originX = 0;
        this._limits = {top: 0, bottom: 0};

        /**
         * Position within the limits (0: highest, 1: lowest) to restore,
         * as soon as the limits for the new image size are known.
         *
         * @type {number|null}
         */
        this._pendingRelativeY = null;

        // DraggableLayer starts dragging, which would move the banner by the
        // first mouse position
        this._dragging = false;
    }

    /**
     * X of the block's origin in image coordinates
     */
    set originX(x) {
        this._setProperty('_originX', x);
    }

    /**
     * Range of the block's origin y: {top, bottom}
     */
    set limits(limits) {
        this._setProperty('_limits', limits);

        if (this._pendingRelativeY !== null) {
            const {top, bottom} = limits;
            const y = top < bottom ? top + this._pendingRelativeY * (bottom - top) : bottom;

            this._setProperty('_y', this._pendingRelativeY >= 1 ? Number.POSITIVE_INFINITY : y);
            this._pendingRelativeY = null;
        }
    }

    /**
     * Y of the block's origin in image coordinates
     */
    get originY() {
        return this._getBlockYpos();
    }

    /**
     * Move the banner back to its lowest position
     */
    resetPosition() {
        this._pendingRelativeY = null;
        this._setProperty('_y', Number.POSITIVE_INFINITY);
    }

    /**
     * The image size changes: keep the banner at the same relative
     * position within its limits. Applied with the next limits.
     */
    keepRelativePosition() {
        const {top, bottom} = this._limits;
        const y = this._getBlockYpos();

        this._pendingRelativeY = !Number.isFinite(this._y) || top >= bottom || y >= bottom
            ? 1
            : Math.max(0, (y - top) / (bottom - top));
    }

    _drag(pos) {
        const deltaY = pos.y - this._mousePos.y;

        this._setProperty('_y', clampBannerY(this._getBlockYpos() + deltaY, this._limits));
    }

    _getTopLimit() {
        return this._limits.top;
    }

    _getBottomLimit() {
        return this._limits.bottom;
    }

    _getBlockYpos() {
        return clampBannerY(this._y, this._limits);
    }

    _getBlockXpos() {
        return this._originX;
    }

    _drawBlockConcrete() {
        this._context.translate(this._getBlockXpos(), this._getBlockYpos());
        this._context.rotate(Banner.angle);
        this._context.drawImage(this._block, 0, 0);
        this._context.setTransform(1, 0, 0, 1, 0, 0);
    }

    _isHover() {
        if (!this._hasBlock()) {
            return false;
        }

        const {x, y} = this._mousePos;

        const insideImage = x >= this._bleed
            && x <= this._canvas.width - this._bleed
            && y >= this._bleed
            && y <= this._canvas.height - this._bleed;

        if (!insideImage) {
            return false;
        }

        const banner = {originX: this._getBlockXpos(), originY: this._getBlockYpos()};
        const {u, v} = toBanner(banner, x, y);

        return u >= 0 && u <= this._getBlockWidth()
            && v >= 0 && v <= this._getBlockHeight();
    }

    _getXstart() {
        return this._getBlockXpos();
    }

    _getXend() {
        return this._getBlockXpos() + this._getBlockWidth() * COS + this._getBlockHeight() * SIN;
    }

    _getYstart() {
        // upper right corner
        return this._getBlockYpos() - this._getBlockWidth() * SIN;
    }

    _getYend() {
        // lower left corner
        return this._getBlockYpos() + this._getBlockHeight() * COS;
    }
}
