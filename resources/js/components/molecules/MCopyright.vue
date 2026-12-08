<template>
    <div class="m-copyright form-group">
        <label for="image_copyright">{{$t('images.create.copyright')}}</label>
        <input
            class="form-control"
            id="image_copyright"
            maxlength="192"
            type="text"
            v-model="copyrightText"
            :placeholder="$t('images.create.copyOptional')"
        >
    </div>
</template>

<script>
    import CanvasStoreMixin from "../../mixins/CanvasStoreMixin";
    export default {
        name: "MCopyright",
        mixins: [CanvasStoreMixin],

        props: {
            /**
             * Use the photographer as originator in the legal form.
             */
            syncLegal: {
                type: Boolean,
                default: true,
            },
        },

        computed: {
            copyrightText: {
                get() {
                    return this.canvasGetter('getCopyrightText');
                },
                set(value) {
                    this.canvasDispatch('setCopyrightText', value);
                }
            },
        },

        methods: {
            updateLegalOriginator(value) {
                this.$store.commit('legal/update', {key: 'originator', value: value});
            },
        },

        watch: {
            copyrightText(val) {
                if (this.syncLegal) {
                    this.updateLegalOriginator(val);
                }
            },
        }
    }
</script>

<style scoped>

</style>
