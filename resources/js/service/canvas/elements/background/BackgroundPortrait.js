import BackgroundPlaceholder from "./BackgroundPlaceholder";

const bgColor = '#dadada';
const figureColor = '#bdbdbd';

/**
 * Placeholder showing the outline of a person (head and shoulders), until
 * the user uploads a photo. The head sits in the upper part of the image,
 * so the banner at the bottom doesn't cover it.
 *
 * The watermark text is ignored.
 */
export default class BackgroundPortrait extends BackgroundPlaceholder {
    _drawBackground() {
        const width = this._canvas.width;
        const height = this._canvas.height;
        const ctx = this._context;

        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, width, height);

        // size relative to the shorter side, so wide formats still fit
        const unit = Math.min(width, height * 0.75);
        const cx = width / 2;
        const headRadius = 0.17 * unit;
        const headY = Math.max(0.3 * height, headRadius * 1.6);
        const shouldersTop = headY + headRadius + 0.05 * unit;
        const shouldersHalfWidth = 0.42 * unit;
        const shouldersRadiusY = 0.22 * unit;

        ctx.fillStyle = figureColor;

        // neck
        ctx.fillRect(cx - headRadius * 0.45, headY, headRadius * 0.9, shouldersTop - headY + shouldersRadiusY);

        // shoulders: upper half of an ellipse, then straight down
        ctx.beginPath();
        ctx.ellipse(cx, shouldersTop + shouldersRadiusY, shouldersHalfWidth, shouldersRadiusY, 0, Math.PI, 2 * Math.PI);
        ctx.lineTo(cx + shouldersHalfWidth, height);
        ctx.lineTo(cx - shouldersHalfWidth, height);
        ctx.closePath();
        ctx.fill();

        // head, with a gap to the shoulders
        ctx.beginPath();
        ctx.arc(cx, headY, headRadius + 0.02 * unit, 0, 2 * Math.PI);
        ctx.fillStyle = bgColor;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, headY, headRadius, 0, 2 * Math.PI);
        ctx.fillStyle = figureColor;
        ctx.fill();
    }
}
