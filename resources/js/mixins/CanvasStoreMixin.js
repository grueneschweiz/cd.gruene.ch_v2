/**
 * Access the canvas store module of the surrounding editor.
 *
 * Every editor registers its own instance of the canvas module (see
 * createCanvasModule) and provides its namespace:
 *
 *     provide() { return {canvasNamespace: 'campaignCanvas'}; }
 *
 * Components using this mixin then read and write that instance. Without a
 * provider, the image editor's default instance 'canvas' is used.
 */
export default {
    inject: {
        canvasNamespace: {default: 'canvas'},
    },

    methods: {
        canvasGetter(name) {
            return this.$store.getters[`${this.canvasNamespace}/${name}`];
        },

        canvasDispatch(name, payload) {
            return this.$store.dispatch(`${this.canvasNamespace}/${name}`, payload);
        },

        canvasCommit(name, payload) {
            return this.$store.commit(`${this.canvasNamespace}/${name}`, payload);
        },
    },
}

/**
 * Like vuex' mapGetters, but for the canvas module of the surrounding editor.
 *
 *     computed: {...mapCanvasGetters({logoId: 'getLogoId'})}
 *
 * @param {Object<string, string>} map local name -> getter name
 */
export function mapCanvasGetters(map) {
    return Object.fromEntries(
        Object.entries(map).map(([local, getter]) => [
            local,
            function () {
                return this.canvasGetter(getter);
            },
        ])
    );
}
