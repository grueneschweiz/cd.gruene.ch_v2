import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const {importFile} = createLoader();
const {
    ensureGuillemets,
    layoutJustified,
    fitSingleLine,
    fitFontScale,
} = await importFile('resources/js/service/canvas/misc/TextLayout.js');

// every char is 10 wide, a space 5
const measure = text => text === ' ' ? 5 : [...text].length * 10;
// arrays from the vm realm are not deepEqual to local ones
const lineTexts = layout => Array.from(layout.lines, line => line.words.map(word => word.text).join(' '));

test('ensureGuillemets wraps plain text', () => {
    assert.equal(ensureGuillemets('Klima jetzt'), '«Klima jetzt»');
    assert.equal(ensureGuillemets('  Klima jetzt\n'), '«Klima jetzt»');
    assert.equal(ensureGuillemets(''), '');
    assert.equal(ensureGuillemets('   '), '');
    assert.equal(ensureGuillemets(null), '');
});

test('ensureGuillemets keeps quotes typed by the user', () => {
    assert.equal(ensureGuillemets('«Klima jetzt»'), '«Klima jetzt»');
    assert.equal(ensureGuillemets('"Klima jetzt"'), '"Klima jetzt"');
    assert.equal(ensureGuillemets('„Klima jetzt“'), '„Klima jetzt“');
    assert.equal(ensureGuillemets('«Klima jetzt».'), '«Klima jetzt».');
    assert.equal(ensureGuillemets('«Klima jetzt»!?'), '«Klima jetzt»!?');
});

test('ensureGuillemets completes half typed guillemets', () => {
    assert.equal(ensureGuillemets('«Klima jetzt'), '«Klima jetzt»');
    assert.equal(ensureGuillemets('Klima jetzt»'), '«Klima jetzt»');
});

test('ensureGuillemets wraps texts that only start or end with a quoted word', () => {
    assert.equal(ensureGuillemets('"Klima" ist wichtig'), '«"Klima" ist wichtig»');
    assert.equal(ensureGuillemets('Wir sagen "Ja"'), '«Wir sagen "Ja"»');
});

test('layoutJustified breaks greedily and justifies all but the last line', () => {
    // 'aaa bbb ccc' = 30 + 5 + 30 + 5 + 30 = 100
    const layout = layoutJustified('aaa bbb ccc dd', 90, measure, {maxGapFactor: 10});

    assert.deepEqual(lineTexts(layout), ['aaa bbb', 'ccc dd']);
    assert.equal(layout.overflow, false);

    const [first, last] = layout.lines;
    assert.equal(first.justified, true);
    assert.equal(first.width, 90);
    assert.deepEqual(Array.from(first.words, word => word.x), [0, 60]); // gap stretched to 30

    assert.equal(last.justified, false);
    assert.deepEqual(Array.from(last.words, word => word.x), [0, 35]);
    assert.equal(last.width, 55);
});

test('layoutJustified balances the line breaks', () => {
    // greedy: 'aa bb cc dd' / 'eeeeeee' (a lone word, ragged) / 'ffffff'
    const layout = layoutJustified('aa bb cc dd eeeeeee ffffff', 100, measure, {maxGapFactor: 5});

    assert.deepEqual(lineTexts(layout), ['aa bb cc', 'dd eeeeeee', 'ffffff']);
    assert.deepEqual(Array.from(layout.lines, line => line.justified), [true, true, false]);
});

test('layoutJustified starts a paragraph on newlines and keeps blank lines inside', () => {
    const layout = layoutJustified('aa bb\ncc\n\ndd\n', 200, measure);

    assert.deepEqual(lineTexts(layout), ['aa bb', 'cc', '', 'dd']);
    assert.ok(layout.lines.every(line => !line.justified));
});

test('layoutJustified keeps words joined by no-break spaces', () => {
    const layout = layoutJustified('aaa bbb !', 80, measure);

    assert.deepEqual(lineTexts(layout), ['aaa', 'bbb !']);
});

test('layoutJustified does not justify single words or huge gaps', () => {
    // 'a bbbbbbbb' fits into 100, the stretched gap would be 10 (= 2 spaces)
    assert.equal(layoutJustified('a bbbbbbbb c', 100, measure).lines[0].justified, true);
    // 'a b' in 100: gap of 80 > 3 spaces
    const layout = layoutJustified('a b ccccccccc', 100, measure, {maxGapFactor: 3});
    assert.deepEqual(lineTexts(layout), ['a b', 'ccccccccc']);
    assert.equal(layout.lines[0].justified, false);
});

test('layoutJustified flags words wider than the line', () => {
    const layout = layoutJustified('a bbbbbbbbbbbb c', 50, measure);

    assert.deepEqual(lineTexts(layout), ['a', 'bbbbbbbbbbbb', 'c']);
    assert.equal(layout.overflow, true);
});

test('layoutJustified handles empty text', () => {
    assert.equal(layoutJustified('', 100, measure).lines.length, 0);
    assert.equal(layoutJustified('\n \n', 100, measure).lines.length, 0);
});

test('fitSingleLine shrinks proportionally down to the minimum', () => {
    const measureAt = (text, size) => text.length * size / 2;

    assert.deepEqual({...fitSingleLine('abcd', 100, measureAt, {maxSize: 40})}, {size: 40, fits: true});
    assert.deepEqual({...fitSingleLine('abcdefghij', 100, measureAt, {maxSize: 40})}, {size: 20, fits: true});
    assert.deepEqual({...fitSingleLine('abcdefghij', 100, measureAt, {maxSize: 40, minSize: 30})}, {size: 30, fits: false});
    assert.deepEqual({...fitSingleLine('', 100, measureAt, {maxSize: 40})}, {size: 40, fits: true});
});

test('fitFontScale finds the largest fitting scale', () => {
    assert.deepEqual({...fitFontScale(() => true, {min: 0.75})}, {scale: 1, fits: true});
    assert.deepEqual({...fitFontScale(() => false, {min: 0.75})}, {scale: 0.75, fits: false});

    const {scale, fits} = fitFontScale(s => s <= 0.83, {min: 0.75, precision: 0.001});
    assert.equal(fits, true);
    assert.ok(scale <= 0.83 && scale > 0.828, `scale ${scale}`);
});
