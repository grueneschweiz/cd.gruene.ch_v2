<template>
    <div class="m-bubble-block form-group">
        <AButtonGroup
            :options="options"
            :title="$t('images.campaign.bubble')"
            v-model="choice"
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

    /** Value of the "without bubble" option */
    const none = 'none';

    /**
     * Show or hide the "GRÜNE WÄHLEN" bubble and choose its language, in
     * one control: "Ohne" hides the bubble, a language shows it.
     *
     * The language is preset from the logo. A manual choice sticks until
     * the next logo change. Hiding the bubble keeps the language.
     */
    export default {
        name: "MBubbleBlock",
        components: {AButtonGroup},
        mixins: [CanvasStoreMixin, SnackbarMixin],

        computed: {
            options() {
                return [
                    {value: none, text: this.$t('images.campaign.bubbleNone')},
                    // the texts on the bubbles: not translated
                    {value: BubbleLanguages.de, text: 'Grüne wählen'},
                    {value: BubbleLanguages.fr, text: 'Votez Vert-e-s'},
                    {value: BubbleLanguages.it, text: 'Vota Verde'},
                ];
            },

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

            choice: {
                get() {
                    return this.showBubble ? this.bubbleLang : none;
                },
                set(value) {
                    if (value === none) {
                        this.showBubble = false;
                        return;
                    }

                    this.bubbleLang = value;
                    this.showBubble = true;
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
