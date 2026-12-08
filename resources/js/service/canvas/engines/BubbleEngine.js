import SubEngine from "./SubEngine";
import Bubble from "../elements/Bubble";
import BubbleLayer from "../layers/BubbleLayer";
import {bubbleLayoutFor, bubbleY} from "../misc/CampaignGeometry";

/**
 * The speech bubble of the campaign post in the lower right corner. Its
 * tail reaches into the banner and it follows the banner when dragged.
 *
 * The image is loaded by the UI and set as engine.bubble = {image, lang}.
 */
export default class BubbleEngine extends SubEngine {
    _bubble;
    _bannerGeometry;

    constructor(events, canvas, drawingContext) {
        super(events, canvas, drawingContext);

        this._events.on('_bubble', value => this._setProperty('_bubble', value));
        this._events.on('_bannerGeometry', value => this._setProperty('_bannerGeometry', value));

        this._element = new Bubble();
        this._layer = new BubbleLayer(canvas, drawingContext);
    }

    draw(forceRepaint = false) {
        const layout = bubbleLayoutFor(this._bubble, {
            width: this._visibleWidth,
            height: this._visibleHeight,
            bleed: this._bleed,
        });

        if (!layout) {
            return;
        }

        let changed = forceRepaint;
        changed = this._drawElement(layout, changed);
        this._drawLayer(layout, true);

        this._events.trigger('bubbleEngineDrawn', changed);
    }

    _drawElement(layout, forceRepaint = false) {
        this._element.image = this._bubble.image;
        this._element.width = layout.width;

        const repaint = this._element.isDirty() || forceRepaint;
        this._element.draw(repaint);

        this._events.trigger('bubbleElementDrawn', repaint);

        return repaint;
    }

    _drawLayer(layout, forceRepaint = false) {
        const banner = this._bannerGeometry;

        this._layer.block = this._element.draw();
        this._layer.x = layout.x;
        this._layer.y = banner ? bubbleY(layout, banner, banner.overlap) : layout.maxY;
        this._layer.bleed = this._bleed;

        const repaint = this._layer.isDirty() || forceRepaint;
        this._layer.draw(repaint);

        this._events.trigger('bubbleLayerDrawn', repaint);

        return repaint;
    }
}
