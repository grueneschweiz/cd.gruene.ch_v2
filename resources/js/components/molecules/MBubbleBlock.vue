<template>
    <div class="m-bubble-block form-group">
        <label
            class="mb-0"
            for="bubble-switch"
        >{{$t('images.campaign.bubble')}}</label>
        <div class="custom-control custom-switch">
            <input
                class="custom-control-input"
                id="bubble-switch"
                type="checkbox"
                v-model="showBubble"
            >
            <label
                class="custom-control-label"
                for="bubble-switch"
            >{{$t('images.campaign.bubbleShow')}}</label>
        </div>

        <AButtonGroup
            v-if="showBubble"
            class="mt-2"
            :options="options"
            :title="$t('images.campaign.bubbleLanguage')"
            v-model="bubbleLang"
        />
    </div>
</template>

<script>
    import AButtonGroup from "../atoms/AButtonGroup";
    import CanvasStoreMixin from "../../mixins/CanvasStoreMixin";
    import SnackbarMixin from "../../mixins/SnackbarMixin";
    import {BubbleLanguages} from "../../service/canvas/campaign/CampaignConstants";
    import {bubbleLangForLogo} from "../../service/campaign/BubbleLanguage";
    import {loadBubbleImage} from "../../service/campaign/BubbleImages";

    /**
     * Show or hide the "GRÜNE WÄHLEN" bubble and choose its language.
     *
     * The language is preset from the logo. A manual choice sticks until
     * the next logo change.
     */
    export default {
        name: "MBubbleBlock",
        components: {AButtonGroup},
        mixins: [CanvasStoreMixin, SnackbarMixin],

        data() {
            return {
                // the texts on the bubbles: not translated
                options: [
                    {value: BubbleLanguages.de, text: 'Grüne wählen'},
                    {value: BubbleLanguages.fr, text: 'Votez Vert-e-s'},
                    {value: BubbleLanguages.it, text: 'Vota Verde'},
                ],
            }
        },

        computed: {
            logoType() {
                return this.canvasGetter('getLogoType');
            },

            showBubble: {
                get() {
                    return this.$store.getters['campaign/getShowBubble'];
                },
                set(value) {
                    this.$store.dispatch('campaign/setShowBubble', value);
                }
            },

            bubbleLang: {
                get() {
                    return this.$store.getters['campaign/getBubbleLang'];
                },
                set(value) {
                    this.$store.dispatch('campaign/setBubbleLang', value);
                }
            },
        },

        methods: {
            loadBubble(lang) {
                if (!lang) {
                    return;
                }

                this.$store.dispatch('campaign/setBubbleIsLoading', true);

                loadBubbleImage(lang)
                    .then(image => {
                        // the user may have switched the language meanwhile
                        if (lang === this.bubbleLang) {
                            this.$store.dispatch('campaign/setBubble', {image, lang});
                        }
                    })
                    .catch(error => this.snackErrorDismiss(error, this.$t('images.campaign.bubbleLoadingFailed')))
                    .finally(() => this.$store.dispatch('campaign/setBubbleIsLoading', false));
            },
        },

        watch: {
            logoType: {
                handler(logoType) {
                    this.bubbleLang = bubbleLangForLogo(logoType, this.$i18n.locale);
                },
                immediate: true,
            },

            bubbleLang: {
                handler(lang) {
                    this.loadBubble(lang);
                },
                immediate: true,
            },
        },
    }
</script>
