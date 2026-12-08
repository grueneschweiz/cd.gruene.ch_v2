import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const {importFile} = createLoader({globals: {process: {env: {NODE_ENV: 'test'}}}});
const {default: EngineBindingMixin} = await importFile('resources/js/mixins/EngineBindingMixin.js');

/**
 * A minimal stand-in for a component using the mixin.
 */
function createVm(engineBindings, state = {}) {
    const calls = [];
    const watchers = new Map();

    const vm = {
        ...state,
        $options: {engineBindings},
        engine: {},
        calls,
        $watch: (source, handler) => watchers.set(source, handler),
        $refs: {
            preview: {
                activate: () => calls.push('activate'),
                draw: force => {
                    calls.push(`draw(${force})`);
                    return Promise.resolve();
                },
            },
        },
        updateLogoWidth: () => calls.push('updateLogoWidth'),
        onEngineInitialized: () => calls.push('initialized'),
    };

    for (const [name, method] of Object.entries(EngineBindingMixin.methods)) {
        vm[name] = method.bind(vm);
    }
    EngineBindingMixin.created.call(vm);

    // simulate a change of a watched value
    vm.change = (source, value) => {
        vm[source] = value;
        watchers.get(source)(value);
    };

    return vm;
}

test('the bindings are applied in order on initialization', () => {
    const order = [];
    const vm = createVm([
        {source: 'bleed', set: (engine, value) => order.push(['bleed', value])},
        {source: 'width', set: (engine, value, vm) => order.push(['width', value, vm.bleed]), after: 'updateLogoWidth'},
        {source: 'text', prop: 'campaignText'},
        {source: 'fontsLoaded', set: null, initial: false},
    ], {bleed: 35, width: 1080, text: 'Hi', fontsLoaded: false});

    vm.onPreviewReady();

    assert.deepEqual(order, [['bleed', 35], ['width', 1080, 35]]);
    assert.equal(vm.engine.campaignText, 'Hi');
    // after hooks are not called on initialization
    assert.deepEqual(vm.calls, ['activate', 'initialized', 'draw(false)']);
});

test('a change sets the engine, calls the after hook and redraws', () => {
    const vm = createVm([
        {source: 'logoType', prop: 'logoType', after: 'updateLogoWidth'},
        {source: 'format', prop: 'format', redraw: 'force'},
        {source: 'fontsLoaded', set: null, redraw: 'force', initial: false},
    ]);

    vm.change('logoType', 'gruene');
    assert.equal(vm.engine.logoType, 'gruene');
    assert.deepEqual(vm.calls, ['updateLogoWidth', 'draw(false)']);

    vm.calls.length = 0;
    vm.change('format', 'digital');
    assert.deepEqual(vm.calls, ['draw(true)']);

    vm.calls.length = 0;
    vm.change('fontsLoaded', true);
    assert.equal('fontsLoaded' in vm.engine, false);
    assert.deepEqual(vm.calls, ['draw(true)']);
});

test('drawing without a preview does nothing', async () => {
    const vm = createVm([]);
    vm.$refs = {};

    await vm.requestDraw(true);
});
