<template>
    <div class="m-campaign-format form-group">
        <div class="d-flex align-items-center">
            <label
                :id="`${uid}-label`"
                class="mb-0"
            >{{ $t('images.campaign.format') }}</label>
            <button
                class="btn btn-link btn-sm pt-0 pb-0"
                type="button"
                @click="showOverview = true"
            >{{ $t('images.campaign.formatOverview') }}</button>
        </div>

        <div
            :aria-labelledby="`${uid}-label`"
            class="d-flex"
            role="radiogroup"
            @keydown="onKeydown"
        >
            <button
                v-for="(format, index) in formats"
                :key="format.id"
                ref="tiles"
                :aria-checked="format.id === selectedId ? 'true' : 'false'"
                :class="{'active': format.id === selectedId, 'ml-1': index > 0}"
                :tabindex="format.id === selectedId ? 0 : -1"
                class="btn btn-outline-secondary btn-sm flex-fill px-1 m-campaign-format__tile"
                role="radio"
                type="button"
                @click="select(format.id)"
            >
                <span
                    :class="{'m-campaign-format__shape--custom': isCustomFormat(format)}"
                    :style="shapeStyle(format)"
                    aria-hidden="true"
                    class="m-campaign-format__shape"
                ></span>
                <span class="d-block text-nowrap">{{ $t(`images.campaign.formats.${format.key}.name`) }}</span>
                <small class="d-block text-nowrap">{{ ratioOf(format) }}</small>
            </button>
        </div>

        <div
            v-if="isCustom"
            class="card card-body bg-light p-2 mt-2"
        >
            <div class="d-flex justify-content-between small" aria-hidden="true">
                <span><i class="mdi mdi-crop-portrait"></i> {{ $t('images.campaign.custom.tall') }}</span>
                <span>{{ $t('images.campaign.custom.wide') }} <i class="mdi mdi-crop-landscape"></i></span>
            </div>

            <input
                :aria-label="$t('images.campaign.custom.ratio')"
                :aria-valuetext="valueText"
                :value="sliderValue"
                class="custom-range"
                max="1000"
                min="0"
                step="1"
                type="range"
                @input="onSlider($event.target.value)"
            >

            <div class="m-campaign-format__ticks small" aria-hidden="true">
                <template v-for="(point, index) in snapPoints">
                    <span
                        :key="`tick-${index}`"
                        :style="{left: trackPos(point.ratio)}"
                        class="m-campaign-format__tick"
                    ></span>
                    <span
                        v-if="point.label"
                        :key="`label-${index}`"
                        :class="tickLabelClass(index)"
                        :style="{left: trackPos(point.ratio)}"
                        class="m-campaign-format__tick-label"
                    >{{ point.label }}</span>
                </template>
            </div>

            <div class="d-flex align-items-center mt-2">
                <input
                    :aria-describedby="`${uid}-hint`"
                    :aria-label="$t('images.campaign.custom.width')"
                    :class="{'is-invalid': error}"
                    :placeholder="$t('images.campaign.custom.width')"
                    :value="customWidth"
                    class="form-control form-control-sm"
                    inputmode="numeric"
                    type="number"
                    @input="onSizeInput('width', $event.target.value)"
                >
                <span class="mx-2" aria-hidden="true">×</span>
                <input
                    :aria-describedby="`${uid}-hint`"
                    :aria-label="$t('images.campaign.custom.height')"
                    :class="{'is-invalid': error}"
                    :placeholder="$t('images.campaign.custom.height')"
                    :value="customHeight"
                    class="form-control form-control-sm"
                    inputmode="numeric"
                    type="number"
                    @input="onSizeInput('height', $event.target.value)"
                >
                <span class="ml-2">px</span>
            </div>

            <small
                :id="`${uid}-hint`"
                :class="{'text-danger': error}"
                aria-live="polite"
                class="d-block mt-1"
            >{{ hint }}</small>
        </div>

        <ODialog
            v-if="showOverview"
            :title="$t('images.campaign.formatOverviewTitle')"
            @close="showOverview = false"
        >
            <ul class="list-unstyled mb-0">
                <li
                    v-for="format in formats"
                    :key="format.id"
                    class="d-flex align-items-start mb-3"
                >
                    <span class="m-campaign-format__overview-shape mr-3" aria-hidden="true">
                        <span
                            :class="{'m-campaign-format__shape--custom': isCustomFormat(format)}"
                            :style="shapeStyle(format)"
                            class="m-campaign-format__shape"
                        ></span>
                    </span>
                    <span>
                        <strong>{{ formatName(format) }}</strong>
                        <span class="text-muted">· {{ isCustomFormat(format) ? customRange : formatRatio(format) }}
                            <template v-if="!isCustomFormat(format)">· {{ format.width }} × {{ format.height }} px</template>
                        </span>
                        <span v-if="!isCustomFormat(format)" class="d-block">{{ formatDescription(format) }}</span>
                    </span>
                </li>
            </ul>
        </ODialog>
    </div>
</template>

<script>
import CanvasStoreMixin, {mapCanvasGetters} from "../../mixins/CanvasStoreMixin";
import ODialog from "../organisms/ODialog";
import {ImageSizes} from "../../service/canvas/ImageSizes";
import {
    CampaignFormats,
    CustomFormatId,
    MaxSide,
    MinSide,
    ratioLabel,
    ratioToSlider,
    sizeForRatio,
    sliderToRatio,
    snapSlider,
    SnapPoints,
    validateSize,
} from "../../service/campaign/CampaignFormats";

const shapeHeight = 24; // px

let uidCounter = 0;

/**
 * Format of the campaign post: five tiles (radio group) and, for the
 * custom format, a ratio slider with pixel inputs.
 *
 * Writes the selected size and the pixel size to the canvas store and an
 * invalid custom size as error code to campaign/formatError.
 */
export default {
    name: "MCampaignFormat",
    components: {ODialog},
    mixins: [CanvasStoreMixin],

    data() {
        return {
            uid: `campaign-format-${uidCounter++}`,
            formats: CampaignFormats,
            snapPoints: SnapPoints,
            // typed values of the custom format, may be invalid
            customWidth: '',
            customHeight: '',
            // slider position 0 … 1000, the last valid ratio
            sliderValue: 0,
            // ratio label of the custom format, null until it was chosen
            customRatio: null,
            customRange: '9:21–4:3',
            showOverview: false,
        }
    },

    computed: {
        ...mapCanvasGetters({
            sizeSelected: 'getSelectedImageSize',
            width: 'getImageWidth',
            height: 'getImageHeight',
        }),

        selectedId() {
            return this.sizeSelected.id;
        },

        isCustom() {
            return this.selectedId === CustomFormatId;
        },

        error() {
            return this.$store.getters['campaign/getFormatError'];
        },

        hint() {
            if (this.error) {
                return this.$t(`images.campaign.custom.errors.${this.error}`, {min: MinSide, max: MaxSide});
            }

            return '';
        },

        valueText() {
            return `${ratioLabel(this.width, this.height)}, ${this.width} × ${this.height} px`;
        },
    },

    created() {
        // the store starts with a preset but without pixel size
        if (!this.isCustom) {
            this.select(this.selectedId);
        } else {
            this.startCustom();
        }
    },

    methods: {
        isCustomFormat(format) {
            return format.id === CustomFormatId;
        },

        formatName(format) {
            return this.$t(`images.campaign.formats.${format.key}.name`);
        },

        formatDescription(format) {
            return this.$t(`images.campaign.formats.${format.key}.description`);
        },

        formatRatio(format) {
            return ratioLabel(format.width, format.height);
        },

        /**
         * Sub-label of a tile: its ratio. The custom format shows its current
         * ratio, or the allowed range, if it wasn't chosen yet.
         */
        ratioOf(format) {
            if (this.isCustomFormat(format)) {
                return this.customRatio || this.customRange;
            }

            return this.formatRatio(format);
        },

        shapeStyle(format) {
            const ratio = this.isCustomFormat(format) ? 1 : format.width / format.height;

            return {
                width: `${Math.round(shapeHeight * ratio)}px`,
                height: `${shapeHeight}px`,
            };
        },

        select(id) {
            const size = ImageSizes.find(entry => entry.id === id);
            this.canvasCommit('setSelectedImageSize', size);

            if (id === CustomFormatId) {
                this.startCustom();
                return;
            }

            this.setError(null);
            this.applySize(size.width, size.height);
        },

        /**
         * Start the custom format from the current size
         */
        startCustom() {
            this.customWidth = this.width;
            this.customHeight = this.height;
            this.sliderValue = Math.round(ratioToSlider(this.width / this.height) * 1000);
            this.customRatio = ratioLabel(this.width, this.height);
            this.setError(validateSize(this.width, this.height));
        },

        onSlider(value) {
            const t = snapSlider(Number(value) / 1000);
            const {width, height} = sizeForRatio(sliderToRatio(t));

            this.sliderValue = Math.round(t * 1000);
            this.customWidth = width;
            this.customHeight = height;
            this.setError(null);
            this.applySize(width, height);
        },

        onSizeInput(side, value) {
            if (side === 'width') {
                this.customWidth = value;
            } else {
                this.customHeight = value;
            }

            const width = Number(this.customWidth);
            const height = Number(this.customHeight);
            const error = validateSize(width, height);

            this.setError(error);

            if (error) {
                return; // keep the last valid size
            }

            // the typed values win: no snapping
            this.sliderValue = Math.round(ratioToSlider(width / height) * 1000);
            this.applySize(width, height);
        },

        applySize(width, height) {
            this.canvasCommit('setImageWidth', width);
            this.canvasCommit('setImageHeight', height);

            if (this.isCustom) {
                this.customRatio = ratioLabel(width, height);
            }
        },

        setError(error) {
            this.$store.dispatch('campaign/setFormatError', error);
        },

        trackPos(ratio) {
            const t = ratioToSlider(ratio);

            // the thumb of .custom-range is 1rem wide
            return `calc(${t} * (100% - 1rem) + 0.5rem)`;
        },

        tickLabelClass(index) {
            if (index === 0) {
                return 'm-campaign-format__tick-label--start';
            }

            if (index === this.snapPoints.length - 1) {
                return 'm-campaign-format__tick-label--end';
            }

            return null;
        },

        onKeydown(event) {
            const keys = {
                ArrowLeft: -1,
                ArrowUp: -1,
                ArrowRight: 1,
                ArrowDown: 1,
            };

            if (!(event.key in keys)) {
                return;
            }

            event.preventDefault();

            const count = this.formats.length;
            const current = this.formats.findIndex(format => format.id === this.selectedId);
            const next = (current + keys[event.key] + count) % count;

            this.select(this.formats[next].id);
            this.$nextTick(() => this.$refs.tiles[next].focus());
        },
    },
}
</script>

<style lang="scss" scoped>
    .m-campaign-format {
        &__tile {
            min-width: 0;
        }

        &__shape {
            display: block;
            margin: 0.25rem auto;
            border: 2px solid currentColor;

            &--custom {
                border-style: dashed;
            }
        }

        &__overview-shape {
            display: block;
            flex: 0 0 2.5rem;
        }

        &__ticks {
            position: relative;
            height: 1.75rem;
        }

        &__tick {
            position: absolute;
            top: 0;
            width: 1px;
            height: 0.375rem;
            background-color: currentColor;
        }

        &__tick-label {
            position: absolute;
            top: 0.375rem;
            transform: translateX(-50%);
            white-space: nowrap;

            &--start {
                // align inward at the ends
                transform: translateX(-0.5rem);
            }

            &--end {
                transform: translateX(calc(-100% + 0.5rem));
            }
        }
    }
</style>
