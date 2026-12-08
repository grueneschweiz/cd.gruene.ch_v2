<template>
    <div class="o-canvas-preview">
        <h3 class="d-block">{{ title || $t('images.create.preview') }}</h3>
        <div class="o-canvas-preview__canvas-zone" ref="canvasZone">
            <canvas
                :class="canvasClasses"
                :style="canvasStyles"
                @mousedown.stop="mouseDragStart($event)"
                @mousemove.stop="mouseMove($event)"
                @mouseout.stop="mouseLeave($event)"
                @mouseenter.stop="mouseEnter($event)"
                @mouseup.stop="mouseDragStop($event)"
                @touchcancel.stop="touchDragStop($event)"
                @touchend.stop="touchDragStop($event)"
                @touchmove.stop.prevent="touchDragMove($event)"
                @touchstart.stop="touchDragStart($event)"
                class="o-canvas-preview__canvas"
                id="canvas"
                ref="canvas"
            >You definitely need a newer browser!
            </canvas>
            <ALoader v-if="loading" class="o-canvas-preview__canvas-loader"/>
        </div>
        <slot name="help"></slot>
    </div>
</template>

<script>
import {HugeImageSurfaceLimit} from "../../service/canvas/Constants";
import debounce from 'lodash/debounce';
import ALoader from "../atoms/ALoader.vue";

/**
 * Renders an image engine onto a visible canvas.
 *
 * Owns everything that is about the preview itself: sizing the canvas to
 * the viewport, forwarding mouse and touch input to the engine (dragging),
 * scheduling repaints and drawing the trim marks for print formats.
 *
 * The parent owns the engine (keep it in the parent's reactive data, the
 * cursor classes rely on it) and is responsible for feeding it with data.
 * The parent should call draw() after it changed engine properties.
 *
 * Lifecycle:
 * 1. the preview emits 'ready' as soon as the canvas exists
 * 2. the parent sets its initial engine properties and calls activate()
 * 3. from then on draw() paints, before it rejects
 */
export default {
    name: "OCanvasPreview",
    components: {ALoader},

    props: {
        engine: {
            type: Object,
            required: true,
        },
        visibleWidth: {
            type: Number,
            required: true,
        },
        visibleHeight: {
            type: Number,
            required: true,
        },
        bleed: {
            type: Number,
            default: 0,
        },
        showBleed: {
            type: Boolean,
            default: false,
        },
        loading: {
            type: Boolean,
            default: false,
        },
        transparentBackground: {
            type: Boolean,
            default: false,
        },
        imageBackground: {
            type: Boolean,
            default: false,
        },
        title: {
            type: String,
            default: null,
        },
        /**
         * Height in px of the content below the canvas (help slot), that
         * must stay visible on large screens.
         */
        reservedHeight: {
            type: Number,
            default: 0,
        },
    },

    data() {
        return {
            canvas: null,
            context: null,

            viewHeight: document.documentElement.clientHeight,
            viewWidth: document.documentElement.clientWidth,
            canvasZoneLeft: 0,
            canvasPos: {
                x: 0,
                y: 0,
                width: 0,
                height: 0,
            },

            mousePos: {
                x: -1,
                y: -1
            },
            dragging: false,

            drawPromises: new Map(),
            requestedAnimationFrame: null,
            initialized: false,
            finalImage: null,
        }
    },

    computed: {
        canvasWidth() {
            return this.showBleed ? this.visibleWidth + this.bleed * 2 : this.visibleWidth;
        },

        canvasHeight() {
            return this.showBleed ? this.visibleHeight + this.bleed * 2 : this.visibleHeight;
        },

        canvasClasses() {
            return {
                'dragging': this.dragging,
                'image-touching': this.engine.getBackgroundDraggable() && this.engine.getBackgroundTouching(),
                'bar-touching': this.engine.getBarDraggable() && this.engine.getBarTouching(),
                'transparent': this.transparentBackground,
                'image': this.imageBackground,
                'huge': this.hugeCanvas,
                'disabled': this.loading,
            }
        },

        canvasStyles() {
            return `height: ${this.previewDims.height}px; width: ${this.previewDims.width}px;`;
        },

        hugeCanvas() {
            return this.visibleWidth * this.visibleHeight > HugeImageSurfaceLimit;
        },

        previewDims() {
            const paddingX = 30;
            const paddingY = 160;
            const vh = this.viewHeight;
            const vw = this.viewWidth;

            const maxHeight = vw < 768 ? 250 : vh - paddingY - this.reservedHeight;
            const maxWidth = vw < 768 ? vw - paddingX : vw - this.canvasZoneLeft - paddingX;

            const imgHeight = this.canvasHeight / 2;
            const imgWidth = this.canvasWidth / 2;

            const hRatio = imgHeight / maxHeight;
            const wRatio = imgWidth / maxWidth;

            let ratio = Math.max(hRatio, wRatio);
            ratio = ratio < 1 ? 1 : ratio;

            const height = imgHeight / ratio;
            const width = imgWidth / ratio;

            return {
                height,
                width,
            }
        },
    },

    created() {
        window.addEventListener('resize', this.setViewDims);
        window.addEventListener('resize', this.setCanvasZoneLeft);
    },

    mounted() {
        this.canvas = this.$refs.canvas;

        this.setCanvasZoneLeft();

        this.$nextTick(() => {
            this.canvas.width = this.canvasWidth;
            this.canvas.height = this.canvasHeight;
            this.context = this.canvas.getContext('2d');

            this.$emit('ready');
        });
    },

    destroyed() {
        window.removeEventListener('resize', this.setViewDims);
        window.removeEventListener('resize', this.setCanvasZoneLeft);

        if (this.requestedAnimationFrame) {
            window.cancelAnimationFrame(this.requestedAnimationFrame);
        }
    },

    methods: {
        /**
         * Hand the mouse state to the engine and allow drawing.
         *
         * Call this once, after the initial engine properties are set.
         */
        activate() {
            this.engine.mousePos = this.mousePos;
            this.engine.dragging = this.dragging;

            this.initialized = true;
        },

        draw(forceRepaint = false) {
            if (!this.initialized) {
                return Promise.reject(new Error('Image engine not yet initialized.'));
            }

            if (!forceRepaint && !this.engine.needsRepaint()) {
                return Promise.reject(new Error('No repaint needed.'));
            }

            if (this.requestedAnimationFrame) {
                window.cancelAnimationFrame(this.requestedAnimationFrame);
                // Only reject if it's not a repaint cancellation
                const promise = this.drawPromises.get(this.requestedAnimationFrame);
                if (promise) {
                    promise.reject(new Error('Repaint cancelled'));
                    this.drawPromises.delete(this.requestedAnimationFrame);
                }
            }

            const drawFn = (resolve) => {
                this.finalImage = this.engine.draw(forceRepaint);

                const width = this.canvasWidth;
                const height = this.canvasHeight;
                const offset = this.showBleed ? 0 : this.bleed;

                this.context.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
                this.context.drawImage(this.finalImage, offset, offset, width, height, 0, 0, width, height);

                if (this.showBleed) {
                    this.drawTrimArea();
                }

                this.$emit('drawn');

                resolve();
                this.drawPromises.delete(this.requestedAnimationFrame);
                this.requestedAnimationFrame = null;
            };

            if (forceRepaint) {
                // draw immediately to avoid draw event canceling.
                // this is needed when the font is loaded.
                return new Promise(res => drawFn(res));
            }

            let resolve, reject;
            const promise = new Promise((res, rej) => {
                resolve = res;
                reject = rej;
            });
            this.requestedAnimationFrame = window.requestAnimationFrame(() => drawFn(resolve));
            this.drawPromises.set(this.requestedAnimationFrame, {resolve, reject});

            return promise;
        },

        /**
         * The final image without any hover or drag marks.
         *
         * Returns the engine's canvas (including the bleed). It is not a copy,
         * so read it before the next draw.
         *
         * @returns {Promise<HTMLCanvasElement>}
         */
        async snapshot() {
            if (this.engine.getBarTouching() || this.engine.getBackgroundTouching()) {
                this.engine.mousePos = {x: -1, y: -1};
                await this.draw(true);
            }

            return this.finalImage;
        },

        drawTrimArea() {
            const ctx = this.context;
            const bleed = this.bleed;

            // grey out trim area
            ctx.lineWidth = bleed;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
            ctx.strokeRect(
                bleed / 2,
                bleed / 2,
                this.visibleWidth + bleed,
                this.visibleHeight + bleed
            );

            // draw trim marks
            const onePx = this.canvasWidth / this.previewDims.width;
            const trimLineLen = bleed / 3 * 2;
            ctx.lineWidth = onePx;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';

            ctx.beginPath();

            // top left
            ctx.moveTo(0, bleed);
            ctx.lineTo(trimLineLen, bleed);
            ctx.moveTo(bleed, 0);
            ctx.lineTo(bleed, trimLineLen);

            // top right
            ctx.moveTo(this.canvasWidth, bleed);
            ctx.lineTo(this.canvasWidth - trimLineLen, bleed);
            ctx.moveTo(this.canvasWidth - bleed, 0);
            ctx.lineTo(this.canvasWidth - bleed, trimLineLen);

            // bottom left
            ctx.moveTo(0, this.canvasHeight - bleed);
            ctx.lineTo(trimLineLen, this.canvasHeight - bleed);
            ctx.moveTo(bleed, this.canvasHeight);
            ctx.lineTo(bleed, this.canvasHeight - trimLineLen);

            // bottom right
            ctx.moveTo(this.canvasWidth, this.canvasHeight - bleed);
            ctx.lineTo(this.canvasWidth - trimLineLen, this.canvasHeight - bleed);
            ctx.moveTo(this.canvasWidth - bleed, this.canvasHeight);
            ctx.lineTo(this.canvasWidth - bleed, this.canvasHeight - trimLineLen);

            ctx.stroke();
        },

        logDebugError(error) {
            if (!process.env.NODE_ENV || process.env.NODE_ENV === 'development') {
                console.debug(error);
            }
        },

        setCanvasZoneLeft: debounce(function () {
            this.canvasZoneLeft = this.$refs.canvasZone
                ? this.$refs.canvasZone.getBoundingClientRect().left
                : 0;
        }, 100),

        setCanvasPos() {
            const pos = this.canvas.getBoundingClientRect();
            this.canvasPos.x = pos.x + window.scrollX;
            this.canvasPos.y = pos.y + window.scrollY;
            this.canvasPos.width = pos.width;
            this.canvasPos.height = pos.height;
        },

        setViewDims: debounce(function () {
            this.viewHeight = document.documentElement.clientHeight;
            this.viewWidth = document.documentElement.clientWidth;
        }, 100),

        ensureEventPosOutsideCanvas(event) {
            const leave = [
                {axis: 'x', distance: event.pageX - this.canvasPos.x, out: this.canvasPos.x - 1},
                {axis: 'x', distance: event.pageX - this.canvasPos.x - this.canvasPos.width, out: this.canvasPos.x + this.canvasPos.width + 1},
                {axis: 'y', distance: event.pageY - this.canvasPos.y, out: this.canvasPos.y - 1},
                {axis: 'y', distance: event.pageY - this.canvasPos.y - this.canvasPos.height, out: this.canvasPos.y + this.canvasPos.height + 1},
            ]
                .map(value => {
                    value.distance = Math.abs(value.distance)
                    return value;
                })
                .reduce((a, b) => a.distance < b.distance ? a : b);

            return {
                pageX: leave.axis === 'x' ? leave.out : event.pageX,
                pageY: leave.axis === 'y' ? leave.out : event.pageY,
            };
        },

        mouseDragStart() {
            this.dragStart();
        },
        mouseMove(event) {
            this.move(event);
        },
        mouseDragStop(event) {
            this.dragStop();
            this.move(event);
        },
        mouseLeave(event) {
            this.dragStop();
            this.move(this.ensureEventPosOutsideCanvas(event));
        },
        mouseEnter(){
            this.setCanvasPos();
        },
        touchDragStart(event) {
            this.setCanvasPos();

            const touch = event.touches[0];
            this.mousePos = this.relImagePos(touch.pageX, touch.pageY);

            this.dragStart();
        },
        touchDragMove(event) {
            this.move(event.touches[0]);
        },
        touchDragStop() {
            this.dragStop();
        },

        dragStart() {
            this.dragging = true;
        },
        dragStop() {
            this.dragging = false;
        },
        move(event) {
            this.mousePos = this.relImagePos(event.pageX, event.pageY);
        },
        relImagePos(absX, absY) {
            const offset = this.showBleed ? 0 : this.bleed;
            const wRatio = this.canvasWidth / this.canvasPos.width;
            const hRatio = this.canvasHeight / this.canvasPos.height;

            return {
                x: (absX - this.canvasPos.x) * wRatio + offset,
                y: (absY - this.canvasPos.y) * hRatio + offset,
            };
        },
    },

    watch: {
        canvasHeight(value) {
            this.canvas.height = value;
            this.draw(true).catch(this.logDebugError);
        },
        canvasWidth(value) {
            this.canvas.width = value;
            this.draw(true).catch(this.logDebugError);
        },
        mousePos() {
            this.engine.mousePos = this.mousePos;
            this.draw().catch(this.logDebugError);
        },
        dragging() {
            this.engine.dragging = this.dragging;
            this.draw().catch(this.logDebugError);
        },
        previewDims(value) {
            this.engine.previewDims = value;
        },
    },
}
</script>

<style lang="scss" scoped>
    .o-canvas-preview {
        background-color: $gray-600;
        padding: 0.25em 0.5em 0.125em;
        color: $white;
        user-select: none;

        @include media-breakpoint-up(lg) {
            position: fixed;
            top: 82px;
            left: 600px;
            padding: 0.5em 1em 0.25em;
        }

        @include media-breakpoint-up(xl) {
            left: calc(25vw + 600px);
            top: 3.5em;
        }

        &__canvas-zone {
            width: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
            position: relative;
        }

        &__canvas-loader {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
        }

        &__canvas {
            &.transparent,
            &.image {
                // https://stackoverflow.com/a/35362074
                background-image: linear-gradient(45deg, #d7d7d7 25%, transparent 25%),
                linear-gradient(-45deg, #d7d7d7 25%, transparent 25%),
                linear-gradient(45deg, transparent 75%, #d7d7d7 75%),
                linear-gradient(-45deg, transparent 75%, #d7d7d7 75%);
                background-size: 20px 20px;
                background-position: 0 0, 0 10px, 10px -10px, -10px 0px;

                &.huge {
                    background: black;
                }
            }

            &.bar-touching,
            &.image-touching {
                cursor: grab;

                &.dragging {
                    cursor: grabbing !important;
                }
            }

            &.disabled {
                pointer-events: none;
                filter: saturate(30%) contrast(30%) blur(2px) brightness(120%);
            }
        }
    }
</style>
