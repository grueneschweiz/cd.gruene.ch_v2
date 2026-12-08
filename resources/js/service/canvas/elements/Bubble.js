import DrawBase from "../misc/DrawBase";

/**
 * The speech bubble of the campaign post, scaled to the given width.
 *
 * The source image is much larger than the bubble on the post. It is halved
 * step by step before the final scaling, which looks much smoother than a
 * single downscaling.
 */
export default class Bubble extends DrawBase {
    constructor() {
        super();

        this._image = null;
        this._width = 0;
    }

    /**
     * @param {HTMLImageElement|null} image
     */
    set image(image) {
        this._setProperty('_image', image);
    }

    /**
     * Width of the bubble in pixels
     */
    set width(width) {
        this._setProperty('_width', Math.round(width));
    }

    _draw() {
        if (!this._hasImage() || this._width <= 0) {
            this._canvas.width = 0;
            this._canvas.height = 0;
            return;
        }

        const width = this._width;
        const height = Math.round(width * this._image.height / this._image.width);

        let source = this._image;
        let sourceWidth = this._image.width;
        let sourceHeight = this._image.height;

        while (sourceWidth / 2 > width) {
            const step = document.createElement('canvas');
            step.width = Math.ceil(sourceWidth / 2);
            step.height = Math.ceil(sourceHeight / 2);

            const context = step.getContext('2d');
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';
            context.drawImage(source, 0, 0, step.width, step.height);

            source = step;
            sourceWidth = step.width;
            sourceHeight = step.height;
        }

        this._canvas.width = width;
        this._canvas.height = height;

        // resizing the canvas resets the context
        this._context.imageSmoothingEnabled = true;
        this._context.imageSmoothingQuality = 'high';
        this._context.drawImage(source, 0, 0, width, height);
    }

    _hasImage() {
        return this._image && this._image.width > 0 && this._image.height > 0;
    }
}
