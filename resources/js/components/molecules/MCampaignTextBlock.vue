<template>
    <div class="m-campaign-text-block">
        <div class="form-group">
            <label class="mb-0" for="campaign-text">{{$t('images.campaign.text')}}</label>
            <textarea
                class="form-control"
                id="campaign-text"
                rows="6"
                :maxlength="maxLength"
                :placeholder="$t('images.campaign.textPlaceholder')"
                v-model="text"
            ></textarea>
            <small class="d-flex justify-content-between">
                <span>{{$t('images.campaign.textHelp')}}</span>
                <span
                    :class="{'text-danger': text.length >= maxLength}"
                    class="ml-2 text-nowrap"
                >{{text.length}} / {{maxLength}}</span>
            </small>
        </div>

        <div class="form-group">
            <label class="mb-0" for="campaign-name">{{$t('images.campaign.name')}}</label>
            <input
                class="form-control"
                id="campaign-name"
                maxlength="60"
                type="text"
                v-model="name"
            >
        </div>

        <div class="form-group">
            <label class="mb-0" for="campaign-subline">{{$t('images.campaign.subline')}}</label>
            <input
                class="form-control"
                id="campaign-subline"
                maxlength="80"
                type="text"
                :placeholder="$t('images.campaign.sublineOptional')"
                v-model="subline"
            >
        </div>

        <div v-if="!textFits" class="alert alert-warning" role="alert">
            {{$t('images.campaign.tooMuchText')}}
        </div>
    </div>
</template>

<script>
    import {MaxQuoteLength} from "../../service/canvas/campaign/CampaignConstants";

    export default {
        name: "MCampaignTextBlock",

        data() {
            return {
                maxLength: MaxQuoteLength,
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

            textFits() {
                return this.$store.getters['campaign/getTextFits'];
            },
        },
    }
</script>
