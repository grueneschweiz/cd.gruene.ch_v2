import CopyrightLayer from "./CopyrightLayer";

/**
 * Places the photo credit horizontally in the top right corner, opposite
 * the logo. The distance to the edges equals the border width, as with the
 * vertical credit of the editor.
 */
export default class CopyrightLayerCampaign extends CopyrightLayer {
    _drawBlock() {
        const margin = this._borderWidth + this._bleed;
        const x = this._canvas.width - margin - this._block.width;
        const y = margin;

        this._context.drawImage(this._block, x, y);
    }
}
