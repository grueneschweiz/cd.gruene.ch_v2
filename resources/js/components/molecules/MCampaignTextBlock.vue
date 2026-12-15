<template>
    <div class="m-campaign-text-block form-group">
        <div class="position-relative mb-1">
            <textarea
                ref="quote"
                :aria-label="$t('images.campaign.text')"
                :maxlength="maxLength"
                :placeholder="$t('images.campaign.textPlaceholder')"
                class="form-control m-campaign-text-block__field m-campaign-text-block__quote"
                rows="3"
                v-model="text"
            ></textarea>
            <small
                :class="{'text-danger': text.length >= maxLength}"
                aria-hidden="true"
                class="text-muted m-campaign-text-block__tag m-campaign-text-block__tag--bottom"
            >{{ text.length }}/{{ maxLength }}</small>
        </div>

        <div class="position-relative mb-1">
            <input
                :aria-label="$t('images.campaign.name')"
                :placeholder="$t('images.campaign.namePlaceholder')"
                class="form-control font-weight-bold text-uppercase m-campaign-text-block__field m-campaign-text-block__name"
                maxlength="60"
                type="text"
                v-model="name"
            >
            <small class="text-muted m-campaign-text-block__tag" aria-hidden="true">{{ $t('images.campaign.nameTag') }}</small>
        </div>

        <div class="position-relative mb-1">
            <input
                :aria-label="$t('images.campaign.subline')"
                :maxlength="maxSublineLength"
                :placeholder="$t('images.campaign.sublinePlaceholder')"
                class="form-control text-uppercase m-campaign-text-block__field m-campaign-text-block__subline"
                type="text"
                v-model="subline"
            >
            <small class="text-muted m-campaign-text-block__tag" aria-hidden="true">{{ $t('images.campaign.sublineTag') }}</small>
        </div>

        <div class="position-relative">
            <input
                :aria-label="$t('images.campaign.copyrightTag')"
                :placeholder="$t('images.campaign.copyrightPlaceholder')"
                class="form-control form-control-sm m-campaign-text-block__field"
                maxlength="192"
                type="text"
                v-model="copyrightText"
            >
            <small class="text-muted m-campaign-text-block__tag" aria-hidden="true">{{ $t('images.campaign.copyrightTag') }}</small>
        </div>

        <div v-if="!textFits" class="alert alert-warning mt-2 mb-0" role="alert">
            {{$t(misfitMessage)}}
        </div>
    </div>
</template>

<script>
    import CanvasStoreMixin from "../../mixins/CanvasStoreMixin";
    import {MaxQuoteLength, MaxSublineLength} from "../../service/canvas/campaign/CampaignConstants";

    /**
     * Text fields of the campaign post. Instead of labels, each field looks
     * like the poster element it fills and carries a small tag inside.
     */
    export default {
        name: "MCampaignTextBlock",
        mixins: [CanvasStoreMixin],

        data() {
            return {
                maxLength: MaxQuoteLength,
                maxSublineLength: MaxSublineLength,
            }
        },

        computed: {
            text: {
                get() {
                    return this.$store.getters['campaign/getText'];
                },
                set(value) {
                    this.$store.dispatch('campaign/setText', value.slice(0, MaxQuoteLength));
                }
            },

            name: {
                get() {
                    return this.$store.getters['campaign/getName'];
                },
                set(value) {
                    this.$store.dispatch('campaign/setName', value);
                }
            },

            subline: {
                get() {
                    return this.$store.getters['campaign/getSubline'];
                },
                set(value) {
                    this.$store.dispatch('campaign/setSubline', value);
                }
            },

            copyrightText: {
                get() {
                    return this.canvasGetter('getCopyrightText');
                },
                set(value) {
                    this.canvasDispatch('setCopyrightText', value);
                }
            },

            textFits() {
                return this.$store.getters['campaign/getTextFits'];
            },

            misfitMessage() {
                const messages = {
                    word: 'images.campaign.tooLongWord',
                    name: 'images.campaign.tooLongName',
                    subline: 'images.campaign.tooLongSubline',
                };

                return messages[this.$store.getters['campaign/getTextMisfit']] || 'images.campaign.tooMuchText';
            },
        },

        mounted() {
            this.growQuote();
        },

        methods: {
            /**
             * Grow the quote field with its content (it starts with 3 rows)
             */
            growQuote() {
                const field = this.$refs.quote;

                if (!field) {
                    return;
                }

                field.style.height = 'auto';
                field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
            },
        },

        watch: {
            text() {
                this.$nextTick(this.growQuote);
            },
        },
    }
</script>

<style lang="scss" scoped>
    .m-campaign-text-block {
        &__field {
            // room for the tag
            padding-right: 5rem;
        }

        &__quote {
            resize: none;
            overflow: hidden;
        }

        // the colour of the text on the poster's band (same as the magenta bars)
        &__quote,
        &__name,
        &__subline {
            color: $primary;
        }

        &__subline {
            font-size: $font-size-sm;
        }

        &__tag {
            position: absolute;
            top: 50%;
            right: 0.75rem;
            transform: translateY(-50%);
            pointer-events: none;

            &--bottom {
                top: auto;
                bottom: 0.375rem;
                transform: none;
            }
        }
    }
</style>
