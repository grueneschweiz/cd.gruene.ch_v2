/**
 * Declaratively bind component state to an image engine.
 *
 * The component using this mixin must
 * - hold the engine in `this.engine`
 * - render an OCanvasPreview with ref="preview" and @ready="onPreviewReady"
 * - declare the bindings in the custom component option `engineBindings`
 *
 * A binding is an object:
 * {
 *     source: 'logoImage',          // component property to watch (getter, computed, data)
 *     prop: 'logoImage',            // engine property to set ...
 *     set: (engine, value, vm) => {}, // ... or a custom setter (null: set nothing)
 *     after: 'updateLogoWidth',     // optional method to call after the value changed
 *     redraw: 'force',              // optional: force a full repaint on change
 *     initial: false,               // optional: do not apply on initialization
 * }
 *
 * The bindings are applied in the given order on initialization (the order
 * matters, e.g. the bleed must be set before the image dimensions). `after`
 * hooks are not called on initialization; use onEngineInitialized() instead.
 */
export default {
    created() {
        this.engineBindingList().forEach(binding => {
            this.$watch(binding.source, value => this.onEngineBindingChanged(binding, value));
        });
    },

    methods: {
        engineBindingList() {
            return this.$options.engineBindings || [];
        },

        applyInitialEngineBindings() {
            this.engineBindingList()
                .filter(binding => binding.initial !== false)
                .forEach(binding => this.setEngineBinding(binding, this[binding.source]));
        },

        setEngineBinding(binding, value) {
            if (typeof binding.set === 'function') {
                binding.set(this.engine, value, this);
            } else if (binding.prop) {
                this.engine[binding.prop] = value;
            }
        },

        onEngineBindingChanged(binding, value) {
            this.setEngineBinding(binding, value);

            if (binding.after) {
                this[binding.after]();
            }

            this.requestDraw(binding.redraw === 'force');
        },

        /**
         * Called by the preview once its canvas exists.
         */
        onPreviewReady() {
            this.applyInitialEngineBindings();
            this.$refs.preview.activate();

            if (typeof this.onEngineInitialized === 'function') {
                this.onEngineInitialized();
            }

            this.requestDraw();
        },

        requestDraw(force = false) {
            const preview = this.$refs.preview;

            if (!preview) {
                return Promise.resolve();
            }

            return preview.draw(force).catch(this.logDebugError);
        },

        logDebugError(error) {
            if (!process.env.NODE_ENV || process.env.NODE_ENV === 'development') {
                console.debug(error);
            }
        },
    },
}
