<template>
    <div class="m-image-zoom">
        <div class="d-flex align-items-center">
            <i class="mdi mdi-zoom-out mr-2" aria-hidden="true"></i>
            <div class="m-image-zoom__track flex-fill">
                <div
                    :style="`width: ${Math.min((1 - scaleUpLimit) * 100, 99)}%;`"
                    class="m-image-zoom__scale-up-zone"
                />
                <input
                    :aria-label="$t('images.create.imageZoom')"
                    :max="1"
                    :min="0"
                    class="form-control-range"
                    step="0.01"
                    type="range"
                    v-model.number="zoom"
                >
            </div>
            <i class="mdi mdi-zoom-in ml-2" aria-hidden="true"></i>
        </div>
        <small
            :class="{'m-image-zoom__scale-up-desc--visible': scaledUp}"
            class="m-image-zoom__scale-up-desc"
        >{{ $t('images.create.scaleUpDesc') }}</small>
    </div>
</template>

<script>
import CanvasStoreMixin, {mapCanvasGetters} from "../../mixins/CanvasStoreMixin";

/**
 * Zoom slider of the background image, with icons instead of a label.
 *
 * The red zone marks the zoom levels, where the photo is scaled up and loses
 * quality, with the same warning as in MBackgroundBlock.
 */
export default {
    name: "MImageZoom",
    mixins: [CanvasStoreMixin],

    computed: {
        ...mapCanvasGetters({
            scaleUpLimit: 'getScaleUpLimit',
        }),

        zoom: {
            get() {
                return this.canvasGetter('getBackgroundZoom');
            },
            set(value) {
                this.canvasDispatch('setBackgroundZoom', value);
            }
        },

        scaledUp() {
            return this.zoom > this.scaleUpLimit;
        },
    },
}
</script>

<style lang="scss" scoped>
    .m-image-zoom {
        &__track {
            position: relative;
            display: flex;
            align-items: center;
        }

        &__scale-up-desc {
            color: darkred;
            opacity: 0;
            width: 100%;
            text-align: right;
            display: block;
            transition: all 0.4s ease;

            &--visible {
                opacity: 1;
            }
        }

        &__scale-up-zone {
            position: absolute;
            right: 0;
            top: 50%;
            height: 8px;
            transform: translateY(-50%);
            background: rgba(227, 52, 47, 0.35);
            user-select: none;
            pointer-events: none;
            border-radius: 0 8px 8px 0;
        }
    }
</style>
