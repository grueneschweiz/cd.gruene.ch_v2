import LogoLayer from "./LogoLayer";
import {logoRect} from "../../misc/CampaignGeometry";

/**
 * The logo of the campaign post: always in the top left corner.
 */
export default class LogoLayerCampaign extends LogoLayer {
    _setPos() {
        const rect = logoRect({
            logoWidth: this._block.width,
            logoHeight: this._block.height,
            width: this._canvas.width - 2 * this._bleed,
            bleed: this._bleed,
        });

        this._x = rect?.x0 ?? 0;
        this._y = rect?.y0 ?? 0;
    }

    _setMargin() {
        // not used: see _setPos()
    }
}
