import Layer from "./Layer";

/**
 * Places the speech bubble. The position is computed by the BubbleEngine.
 */
export default class BubbleLayer extends Layer {
    constructor(canvas, context) {
        super(canvas, context);

        this._x = 0;
        this._y = 0;
    }

    set x(x) {
        this._setProperty('_x', x);
    }

    set y(y) {
        this._setProperty('_y', y);
    }

    _drawBlock() {
        if (!this._block.width || !this._block.height) {
            return;
        }

        this._context.drawImage(this._block, this._x, this._y);
    }
}
