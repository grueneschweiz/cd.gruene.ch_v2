import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const {importFile} = createLoader();
const formats = await importFile('resources/js/service/campaign/CampaignFormats.js');
const {
    MinRatio,
    MaxRatio,
    SnapPoints,
    sliderToRatio,
    ratioToSlider,
    snapSlider,
    sizeForRatio,
    validateSize,
    ratioLabel,
} = formats;

const near = (actual, expected, tolerance = 1e-9) => assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${expected} ± ${tolerance}, got ${actual}`
);

test('the slider runs from 9:21 to 4:3', () => {
    near(sliderToRatio(0), 9 / 21);
    near(sliderToRatio(1), 4 / 3);
    near(sliderToRatio(-1), 9 / 21);
    near(sliderToRatio(2), 4 / 3);
});

test('the slider is logarithmic', () => {
    // the geometric mean of the ends sits in the middle
    near(sliderToRatio(0.5), Math.sqrt(MinRatio * MaxRatio));
    // 1:1 is not in the middle of a linear scale
    assert.ok(Math.abs(ratioToSlider(1) - (1 - MinRatio) / (MaxRatio - MinRatio)) > 0.05);
});

test('slider and ratio are inverse', () => {
    for (const t of [0, 0.1, 0.37, 0.5, 0.92, 1]) {
        near(ratioToSlider(sliderToRatio(t)), t);
    }
});

test('the slider snaps within 2% of the track', () => {
    for (const {ratio} of SnapPoints) {
        const t = ratioToSlider(ratio);
        near(snapSlider(Math.min(1, t + 0.015)), t);
        near(snapSlider(Math.max(0, t - 0.015)), t);
    }

    // between 1:1 and 4:3, far from both
    const between = (ratioToSlider(1) + ratioToSlider(4 / 3)) / 2;
    near(snapSlider(between), between);
});

test('the slider sets the width to 1080', () => {
    assert.deepEqual({...sizeForRatio(4 / 5)}, {width: 1080, height: 1350});
    assert.deepEqual({...sizeForRatio(9 / 16)}, {width: 1080, height: 1920});
    assert.deepEqual({...sizeForRatio(9 / 21)}, {width: 1080, height: 2520});
    assert.deepEqual({...sizeForRatio(4 / 3)}, {width: 1080, height: 810});
});

test('every slider size is valid', () => {
    for (let t = 0; t <= 1; t += 0.01) {
        const {width, height} = sizeForRatio(sliderToRatio(t));
        assert.equal(validateSize(width, height), null, `${width} × ${height}`);
    }
});

test('custom sizes are validated', () => {
    assert.equal(validateSize(1080, 1350), null);
    assert.equal(validateSize(1080, 2520), null);
    assert.equal(validateSize(1080, 810), null);
    assert.equal(validateSize(600, 600), null);
    assert.equal(validateSize(3000, 4000), null);

    assert.equal(validateSize(1080, 2600), 'tooTall');
    assert.equal(validateSize(1200, 800), 'tooWide');
    assert.equal(validateSize(599, 700), 'tooSmall');
    assert.equal(validateSize(3000, 4001), 'tooLarge');
    assert.equal(validateSize(NaN, 1000), 'invalid');
    assert.equal(validateSize(1080.5, 1000), 'invalid');
    assert.equal(validateSize(0, 1000), 'invalid');
});

test('ratios get readable labels', () => {
    assert.equal(ratioLabel(1080, 1350), '4:5');
    assert.equal(ratioLabel(1080, 1440), '3:4');
    assert.equal(ratioLabel(1080, 1080), '1:1');
    assert.equal(ratioLabel(1080, 1920), '9:16');
    assert.equal(ratioLabel(1080, 2520), '9:21');
    assert.equal(ratioLabel(1080, 810), '4:3');
    assert.equal(ratioLabel(1080, 1620), '2:3');
    assert.equal(ratioLabel(1200, 1000), '6:5');
    assert.equal(ratioLabel(1000, 1234), '13:16');
});
