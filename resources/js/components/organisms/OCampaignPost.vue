<template>
    <div class="o-campaign-post pb-5 mb-4 pb-lg-0 mb-lg-0">
        <MLogoBlock logo-color="white"/>
        <MCampaignFormat/>
        <MBackgroundBlock photo-only/>

        <!-- fixed on large screens (right column), in the flow on small ones -->
        <OCanvasPreview
            ref="preview"
            :engine="engine"
            :visible-width="visibleWidth"
            :visible-height="visibleHeight"
            :bleed="bleed"
            :show-bleed="false"
            :loading="loading"
            :image-background="hasImageBackground"
            :reserved-height="previewFooterHeight"
            class="mb-3"
            @ready="onPreviewReady"
            @drawn="onDrawn"
        >
            <template #help>
                <!-- before the upload: only the hint to upload a photo -->
                <p v-if="!hasImageBackground" class="mt-2 mb-1">{{$t('images.campaign.photoMissing')}}</p>

                <template v-else>
                    <MImageZoom class="mt-1"/>
                    <small v-if="backgroundIsDraggable" class="d-block">{{$t('images.campaign.dragHelp')}}</small>
                    <small v-else class="d-block">{{$t('images.campaign.dragHelpBanner')}}</small>

                    <div class="d-none d-lg-block mt-2 mb-1">
                        <button
                            :disabled="!!missingHint"
                            class="btn btn-primary btn-block"
                            @click="save()"
                        >{{$t('images.create.generate')}}</button>
                        <small v-if="missingHint" class="d-block mt-1">{{missingHint}}</small>
                    </div>
                </template>
            </template>
        </OCanvasPreview>

        <MCampaignTextBlock/>
        <MBubbleBlock/>

        <div v-if="hasImageBackground" class="d-lg-none fixed-bottom bg-light border-top p-2">
            <button
                :disabled="!!missingHint"
                class="btn btn-primary btn-block"
                @click="save()"
            >{{$t('images.create.generate')}}</button>
            <small v-if="missingHint" class="d-block mt-1">{{missingHint}}</small>
        </div>
    </div>
</template>

<script>
import {BackgroundTypes} from "../../service/canvas/Constants";
import {MaxSide, MinSide} from "../../service/campaign/CampaignFormats";
import CampaignImageEngine from "../../service/canvas/CampaignImageEngine";
import {BannerText} from "../../service/canvas/campaign/CampaignConstants";
import {ensureGuillemets} from "../../service/canvas/misc/TextLayout";
import {createPrivateSaveRequest} from "../../service/save/SaveProfiles";
import {loadFont} from "../../service/FontLoader";
import {mapCanvasGetters} from "../../mixins/CanvasStoreMixin";
import EngineBindingMixin from "../../mixins/EngineBindingMixin";
import SnackbarMixin from "../../mixins/SnackbarMixin";
import OCanvasPreview from "./OCanvasPreview.vue";
import MLogoBlock from "../molecules/MLogoBlock";
import MCampaignFormat from "../molecules/MCampaignFormat";
import MBackgroundBlock from "../molecules/MBackgroundBlock";
import MImageZoom from "../molecules/MImageZoom";
import MCampaignTextBlock from "../molecules/MCampaignTextBlock";
import MBubbleBlock from "../molecules/MBubbleBlock";

/**
 * Store module with the image state of the campaign post. The molecules
 * (logo, size, background, copyright) inject it, see CanvasStoreMixin.
 */
const canvasNamespace = 'campaignCanvas';

/**
 * The campaign post ("Wahlkampf-Post"): candidate photo, white logo, rotated
 * magenta banner with a quote and the candidate's name, optional bubble.
 *
 * Posts are saved privately: they don't show up in the gallery.
 */
export default {
    name: "OCampaignPost",
    components: {
        OCanvasPreview,
        MLogoBlock,
        MCampaignFormat,
        MBackgroundBlock,
        MImageZoom,
        MCampaignTextBlock,
        MBubbleBlock,
    },
    mixins: [EngineBindingMixin, SnackbarMixin],

    provide: {
        canvasNamespace,
    },

    /**
     * Store state -> engine. Applied in this order on initialization.
     * See EngineBindingMixin.
     */
    engineBindings: [
        {source: 'logoImage', prop: 'logoImage'},
        {source: 'logoType', prop: 'logoType', after: 'updateLogoWidth'},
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
        {source: 'previewQuote', prop: 'campaignText'},
        {source: 'previewName', prop: 'candidateName'},
        {source: 'subline', prop: 'candidateSubline'},
        {source: 'engineBubble', prop: 'bubble'},
        {source: 'copyrightText', set: (engine, value, vm) => vm.setCopyrightText()},
        {source: 'fontsLoaded', set: null, redraw: 'force', initial: false},
    ],

    data() {
        return {
            engine: new CampaignImageEngine(),
            fontsLoaded: false,
            // zoom, help text and generate button below the preview
            previewFooterHeight: 110,
        }
    },

    computed: {
        ...mapCanvasGetters({
            logoImage: 'getLogoImage',
            logoType: 'getLogoType',
            logoId: 'getLogoId',
            format: 'getFormat',
            visibleHeight: 'getImageHeight',
            visibleWidth: 'getImageWidth',
            backgroundType: 'getBackgroundType',
            backgroundImage: 'getBackgroundImage',
            backgroundZoom: 'getBackgroundZoom',
            backgroundWatermarkText: 'getBackgroundWatermarkText',
            copyrightText: 'getCopyrightText',
            bleed: 'getBleed',
            backgroundIsLoading: 'getBackgroundIsLoading',
            logoIsLoading: 'getLogoIsLoading',
            resolution: 'getResolution',
            colorEncoding: 'getColorEncoding',
            media: 'getMedia',
        }),

        text() {
            return this.$store.getters['campaign/getText'];
        },

        name() {
            return this.$store.getters['campaign/getName'];
        },

        subline() {
            return this.$store.getters['campaign/getSubline'];
        },

        hasText() {
            return !!this.text.trim() && !!this.name.trim();
        },

        /**
         * Sample texts keep the banner visible, until the user typed their
         * own. Generating is only possible with real texts (missingHint).
         */
        previewQuote() {
            return ensureGuillemets(this.text.trim() ? this.text : this.$t('images.campaign.sampleText'));
        },

        previewName() {
            return this.name.trim() ? this.name : this.$t('images.campaign.sampleName');
        },

        formatError() {
            return this.$store.getters['campaign/getFormatError'];
        },

        missingHint() {
            if (this.formatError) {
                return this.$t(`images.campaign.custom.errors.${this.formatError}`, {min: MinSide, max: MaxSide});
            }

            if (!this.hasImageBackground) {
                return this.$t('images.campaign.photoMissing');
            }

            if (!this.hasText) {
                return this.$t('images.campaign.textMissing');
            }

            return null;
        },

        engineBubble() {
            const bubble = this.$store.getters['campaign/getBubble'];

            if (!this.$store.getters['campaign/getShowBubble'] || !bubble) {
                return null;
            }

            // a plain object: the engine compares it by value
            return {image: bubble.image, lang: bubble.lang};
        },

        hasImageBackground() {
            return this.backgroundType === BackgroundTypes.image && !!this.backgroundImage;
        },

        backgroundIsDraggable() {
            if (!this.hasImageBackground) {
                return false;
            }

            return this.visibleWidth < this.backgroundImage.width
                || this.visibleHeight < this.backgroundImage.height;
        },

        loading() {
            return this.backgroundIsLoading
                || this.logoIsLoading
                || this.$store.getters['campaign/getBubbleIsLoading'];
        },
    },

    created() {
        // redraw in any case: use the fonts that did load
        const families = [BannerText.quoteFont, BannerText.nameFont, BannerText.sublineFont];
        Promise.allSettled(families.map(family => loadFont(family)))
            .then(results => {
                this.fontsLoaded = true;

                const failed = results.find(result => result.status === 'rejected');
                if (failed) {
                    this.snackErrorDismiss(failed.reason, this.$t('images.create.fontLoadingFailed'));
                }
            });
    },

    methods: {
        /**
         * Used by mapCanvasGetters. This component provides the namespace,
         * so it can't inject it like its children (CanvasStoreMixin).
         */
        canvasGetter(name) {
            return this.$store.getters[`${canvasNamespace}/${name}`];
        },

        onEngineInitialized() {
            this.updateLogoWidth();
        },

        onDrawn() {
            this.$store.dispatch('campaign/setTextFits', this.engine.getTextFitsImage());
            this.$store.dispatch('campaign/setTextMisfit', this.engine.getTextMisfit());
            this.$store.dispatch(`${canvasNamespace}/setScaleUpLimit`, this.engine.getScaleUpLimit());
        },

        updateLogoWidth() {
            this.$store.dispatch(`${canvasNamespace}/setLogoWidth`, this.engine.getLogoWidth());
        },

        setCopyrightText() {
            this.engine.copyrightText = this.copyrightText
                ? this.$t('images.create.imageCopyInfo', {photographer: this.copyrightText})
                : '';
        },

        async save() {
            if (this.missingHint) {
                return;
            }

            const canvas = await this.$refs.preview.snapshot();

            this.$emit('save', {
                canvas,
                request: this.createSaveRequest(),
            });
        },

        createSaveRequest() {
            return createPrivateSaveRequest({
                logoId: this.logoId,
                backgroundType: this.backgroundType,
                bleed: this.bleed,
                resolution: this.resolution,
                keywords: `${this.name} ${this.subline}`,
                download: {
                    format: this.format,
                    colorEncoding: this.colorEncoding,
                    media: this.media,
                },
            });
        },
    },
}
</script>

<style lang="scss" scoped>
    .o-campaign-post {
        @include media-breakpoint-up(lg) {
            width: 550px;
        }
    }
</style>
