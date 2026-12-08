<template>
    <div>
        <MHeader>{{$t('images.campaign.title')}}</MHeader>
        <OCampaignPost @save="onSave"/>

        <OImageDialog
            :image-data="imageData"
            :request="saveRequest"
            @close="onClose"
            v-if="imageData"
        />
    </div>
</template>

<script>
    import OCampaignPost from "../organisms/OCampaignPost";
    import OImageDialog from "../organisms/OImageDialog";
    import MHeader from "../molecules/MHeader";

    export default {
        name: "CampaignPostCreate",
        components: {OCampaignPost, OImageDialog, MHeader},

        data() {
            return {
                imageData: null,
                saveRequest: null,
            }
        },

        methods: {
            onSave({canvas, request}) {
                this.saveRequest = request;
                this.imageData = {canvas};
            },

            onClose() {
                this.imageData = null;
                this.saveRequest = null;
            },
        },
    }
</script>
