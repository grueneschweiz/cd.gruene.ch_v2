<template>
    <div class="o-imagery" ref="container">
        <div class="o-imagery__controls-1">
            <MLogoBlock/>
            <MStyleSetBlock/>
            <MFormat/>
            <MSizeBlock/>
            <MBackgroundBlock :bgImageId="bgImageId"/>
        </div>

        <OCanvasPreview
            ref="preview"
            :engine="engine"
            :visible-width="visibleWidth"
            :visible-height="visibleHeight"
            :bleed="bleed"
            :show-bleed="showBleed"
            :loading="loading"
            :transparent-background="backgroundType === backgroundTypes.transparent"
            :image-background="backgroundType === backgroundTypes.image"
            @ready="onPreviewReady"
            @drawn="onDrawn"
        >
            <template #help>
                <small v-if="backgroundIsDraggable">{{$t('images.create.dragHelp')}}</small>
                <small v-else>{{$t('images.create.dragHelpBar')}}</small>
            </template>
        </OCanvasPreview>

        <div class="o-imagery__controls-2">
            <MBarBlock class="mt-2"/>

            <MCopyright
                v-if="hasImageBackground"
            />

            <MAlignment
                v-if="styleSet === styleSetTypes.green ||
                styleSet === styleSetTypes.green2025 ||
                styleSet === styleSetTypes.green2025Centered"
            />

            <MColorScheme/>

            <MShadowBlock
                v-if="styleSet === styleSetTypes.young"
            />

            <MBorderBlock/>

            <div class="d-sm-flex align-items-center mb-3">
                <button
                    :disabled="backgroundType === backgroundTypes.placeholder"
                    class="btn btn-primary"
                    @click="save()">{{$t('images.create.generate')}}
                </button>
                <small
                    v-if="backgroundType === backgroundTypes.placeholder"
                    class="d-block ml-sm-2"
                >{{ $t('images.create.placeholderDisabledSave') }}</small>
            </div>

        </div>
    </div>
</template>

<script>
import {BackgroundTypes, StyleSetTypes} from "../../service/canvas/Constants";
import MBarBlock from "../molecules/MBarBlock";
import MBackgroundBlock from "../molecules/MBackgroundBlock";
import MBorderBlock from "../molecules/MBorderBlock";
import MLogoBlock from "../molecules/MLogoBlock";
import MStyleSetBlock from "../molecules/MStyleSetBlock";
import MSizeBlock from "../molecules/MSizeBlock";
import MAlignment from "../molecules/MAlignment";
import MColorScheme from "../molecules/MColorScheme";
import MShadowBlock from "../molecules/MShadowBlock";
import MCopyright from "../molecules/MCopyright";
import {mapGetters} from "vuex";
import MFormat from "../molecules/MFormat.vue";
import ImageEngine from "../../service/canvas/ImageEngine";
import OCanvasPreview from "./OCanvasPreview.vue";
import EngineBindingMixin from "../../mixins/EngineBindingMixin";
import {createGallerySaveRequest} from "../../service/save/SaveProfiles";

    export default {
        name: "OImagery",
        components: {
            OCanvasPreview,
            MFormat,
            MCopyright,
            MAlignment,
            MSizeBlock,
            MBorderBlock,
            MBackgroundBlock,
            MBarBlock,
            MColorScheme,
            MLogoBlock,
            MStyleSetBlock,
            MShadowBlock,
        },
        mixins: [EngineBindingMixin],

        props: {
            bgImageId: {
                type: Number,
                default: null,
                required: false,
            }
        },

        /**
         * Store state -> engine. Applied in this order on initialization.
         * See EngineBindingMixin.
         */
        engineBindings: [
            {source: 'logoImage', prop: 'logoImage'},
            {source: 'logoType', prop: 'logoType', after: 'updateLogoWidth'},
            {source: 'styleSet', prop: 'styleSet'},
            {source: 'format', prop: 'format', redraw: 'force'},
            {source: 'bleed', prop: 'bleed'},
            {
                source: 'visibleWidth',
                set: (engine, value, vm) => {
                    engine.bleed = vm.bleed;
                    engine.visibleWidth = value;
                },
                after: 'updateLogoWidth',
            },
            {
                source: 'visibleHeight',
                set: (engine, value, vm) => {
                    engine.bleed = vm.bleed;
                    engine.visibleHeight = value;
                },
                after: 'updateLogoWidth',
            },
            {source: 'backgroundType', prop: 'backgroundType'},
            {source: 'backgroundImage', prop: 'backgroundImage'},
            {source: 'backgroundZoom', prop: 'backgroundZoom'},
            {source: 'backgroundWatermarkText', prop: 'backgroundWatermarkText'},
            {source: 'bars', prop: 'bars', redraw: 'force'},
            {source: 'fontSizePercent', prop: 'fontSizePercent'},
            {source: 'hasTopShadow', prop: 'topShadow'},
            {source: 'hasBottomShadow', prop: 'bottomShadow'},
            {source: 'hasBorder', prop: 'hasBorder'},
            {source: 'copyrightText', set: (engine, value, vm) => vm.setCopyrightText()},
            {source: 'alignment', prop: 'alignment'},
            {source: 'fontsLoaded', set: null, redraw: 'force', initial: false},
        ],

        data() {
            return {
                backgroundTypes: BackgroundTypes,
                styleSetTypes: StyleSetTypes,
                engine: new ImageEngine(),
            }
        },

        computed: {
            ...mapGetters({
                logoImage: 'canvas/getLogoImage',
                logoType: 'canvas/getLogoType',
                styleSet: 'canvas/getStyleSet',
                format: 'canvas/getFormat',
                visibleHeight: 'canvas/getImageHeight',
                visibleWidth: 'canvas/getImageWidth',
                backgroundType: 'canvas/getBackgroundType',
                backgroundImage: 'canvas/getBackgroundImage',
                backgroundZoom: 'canvas/getBackgroundZoom',
                backgroundWatermarkText: 'canvas/getBackgroundWatermarkText',
                bars: 'canvas/getBars',
                fontSizePercent: 'canvas/getFontSizePercent',
                hasTopShadow: 'canvas/getHasTopShadow',
                hasBottomShadow: 'canvas/getHasBottomShadow',
                hasBorder: 'canvas/getHasBorder',
                copyrightText: 'canvas/getCopyrightText',
                alignment: 'canvas/getAlignment',
                fontsLoaded: 'canvas/getFontsLoaded',
                bleed: 'canvas/getBleed',
                showBleed: 'canvas/getShowBleed',
                backgroundIsLoading: 'canvas/getBackgroundIsLoading',
                logoIsLoading: 'canvas/getLogoIsLoading',
                logoId: 'canvas/getLogoId',
                resolution: 'canvas/getResolution',
                colorEncoding: 'canvas/getColorEncoding',
                media: 'canvas/getMedia',
                backgroundImageMimeType: 'canvas/getBackgroundImageMimeType',
                backgroundImageId: 'canvas/getBackgroundImageId',
            }),

            hasImageBackground() {
                return this.backgroundType === BackgroundTypes.image && this.backgroundImage;
            },

            backgroundIsDraggable() {
                if (!this.hasImageBackground) {
                    return false;
                }

                return this.visibleWidth < this.backgroundImage.width
                    || this.visibleHeight < this.backgroundImage.height;
            },

            loading() {
                return this.backgroundIsLoading || this.logoIsLoading;
            }
        },

        methods: {
            onEngineInitialized() {
                this.updateLogoWidth();
            },

            onDrawn() {
                this.updateTextFitsImage();
                this.updateScaleUpLimit();
            },

            updateLogoWidth() {
                this.$store.dispatch('canvas/setLogoWidth', this.engine.getLogoWidth())
            },

            updateScaleUpLimit() {
                this.$store.dispatch('canvas/setScaleUpLimit', this.engine.getScaleUpLimit())
            },

            updateTextFitsImage() {
                this.$store.dispatch('canvas/setTextFitsImage', this.engine.getTextFitsImage())
            },

            setCopyrightText() {
                if (this.copyrightText) {
                    this.engine.copyrightText = this.$t('images.create.imageCopyInfo', {photographer: this.copyrightText});
                } else {
                    this.engine.copyrightText = '';
                }
            },

            async save() {
                const canvas = await this.$refs.preview.snapshot();

                this.$emit('save', {
                    canvas,
                    request: this.createSaveRequest(),
                });
            },

            createSaveRequest() {
                const keywords = this.bars
                    .map(bar => bar.text)
                    .reduce((concatenated, barText) => concatenated + ' ' + barText, '');

                return createGallerySaveRequest({
                    logoId: this.logoId,
                    backgroundType: this.backgroundType,
                    bleed: this.bleed,
                    resolution: this.resolution,
                    keywords,
                    download: {
                        format: this.format,
                        colorEncoding: this.colorEncoding,
                        media: this.media,
                    },
                    raw: {
                        image: this.backgroundImage,
                        mimeType: this.backgroundImageMimeType,
                        reuseId: this.backgroundImageId,
                    },
                });
            },
        },
    }
</script>

<style lang="scss" scoped>
    .o-imagery {
        @include media-breakpoint-up(lg) {
            width: 550px;
        }
    }
</style>
