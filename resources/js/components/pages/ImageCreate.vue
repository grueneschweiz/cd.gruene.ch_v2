<template>
    <div>
        <MHeader>{{$t('images.create.title')}}</MHeader>
        <OImagery
            @save="onSave"
            :bgImageId="bgImageId"
        />

        <OImageDialog
            :image-data="imageData"
            :request="saveRequest"
            @close="onClose"
            @original-saved="onOriginalSaved"
            v-if="imageData"
        />
    </div>
</template>

<script>
    import OImagery from "../organisms/OImagery";
    import OImageDialog from "../organisms/OImageDialog";
    import MHeader from "../molecules/MHeader";

    export default {
        name: "ImageCreate",
        components: {OImageDialog, OImagery, MHeader},

        data() {
            return {
                imageData: null,
                saveRequest: null,
            }
        },

        props: {
            bgImageId: {
                type: Number,
                default: null,
                required: false,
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

            onOriginalSaved(id) {
                this.$store.dispatch('canvas/setBackgroundImageId', id);
            },
        },
    }
</script>

<style scoped>

</style>
