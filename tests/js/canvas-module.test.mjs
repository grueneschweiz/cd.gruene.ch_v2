import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const {importFile} = createLoader({real: ['/Constants', '/ImageSizes']});
const {default: canvas, createCanvasModule} = await importFile('resources/js/store/modules/canvas.js');

test('every module instance has its own state', () => {
    const a = createCanvasModule();
    const b = createCanvasModule();

    const stateA = a.state();
    const stateB = b.state();

    assert.notEqual(stateA, stateB);
    assert.notEqual(stateA.bars, stateB.bars);

    stateA.bars.push({text: 'only in a'});
    assert.equal(stateB.bars.length, 3);
    assert.equal(canvas.state().bars.length, 3);
});

test('a state function returns a fresh object each time', () => {
    const module = createCanvasModule();

    assert.notEqual(module.state().bars, module.state().bars);
});

test('overrides replace the defaults', () => {
    const module = createCanvasModule({backgroundType: 'placeholder', hasBorder: false});
    const state = module.state();

    assert.equal(module.namespaced, true);
    assert.equal(state.backgroundType, 'placeholder');
    assert.equal(state.hasBorder, false);
    assert.equal(state.fontSizePercent, 50);
});

test('the default module keeps the editor defaults', () => {
    const state = canvas.state();

    assert.equal(state.backgroundType, 'gradient');
    assert.equal(state.hasBorder, true);
    assert.equal(canvas.getters.getBleed(state), 35);
});
