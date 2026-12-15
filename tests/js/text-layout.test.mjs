import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const {importFile} = createLoader();
const {
    ensureGuillemets,
    layoutJustified,
    splitAtHyphens,
    splitWord,
    fitSingleLine,
    fitName,
    fitFontScale,
} = await importFile('resources/js/service/canvas/misc/TextLayout.js');

// every char is 10 wide, a space 5
const measure = text => text === ' ' ? 5 : [...text].length * 10;
const near = (actual, expected, tolerance = 1e-9) => assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${expected} ± ${tolerance}, got ${actual}`
);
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

test('layoutJustified avoids ragged lines in the middle of a paragraph', () => {
    // before: 'aaaaa b' / 'c dddddd' (both too loose, left aligned) / 'eeeeeee f'
    const layout = layoutJustified('aaaaa b c dddddd eeeeeee f', 100, measure, {maxGapFactor: 3});

    assert.deepEqual(lineTexts(layout), ['aaaaa b c', 'dddddd', 'eeeeeee f']);
    assert.deepEqual(Array.from(layout.lines, line => line.justified), [true, false, false]);
});

test('splitAtHyphens splits compounds after the hyphen', () => {
    assert.deepEqual([...splitAtHyphens('Klima-Initiative')], ['Klima-', 'Initiative']);
    assert.deepEqual([...splitAtHyphens('Netto-Null-Schweiz')], ['Netto-', 'Null-', 'Schweiz']);
    assert.deepEqual([...splitAtHyphens('«Klima-Initiative»')], ['«Klima-', 'Initiative»']);
    // too short or no letters on both sides
    assert.deepEqual([...splitAtHyphens('E-Bike')], ['E-Bike']);
    assert.deepEqual([...splitAtHyphens('2020-2024')], ['2020-2024']);
    assert.deepEqual([...splitAtHyphens('-5')], ['-5']);
});

test('splitWord splits at soft hyphens', () => {
    const pieces = splitWord('Klima\u00ADschutz-Gesetz');

    assert.deepEqual(Array.from(pieces, piece => piece.text), ['Klima', 'schutz-', 'Gesetz']);
    assert.deepEqual(Array.from(pieces, piece => piece.softHyphen), [true, false, false]);
});

test('layoutJustified breaks after the hyphen of a compound', () => {
    // 'aaaa-bbbb' (90) doesn't fit after 'xx', but 'xx aaaa-' (75) does
    const layout = layoutJustified('xx aaaa-bbbb', 80, measure);

    assert.deepEqual(lineTexts(layout), ['xx aaaa-', 'bbbb']);
    assert.equal(layout.lines[0].justified, true);
    assert.equal(layout.overflow, false);

    // joined, if there is room
    assert.deepEqual(lineTexts(layoutJustified('xx aaaa-bbbb', 200, measure)), ['xx aaaa-bbbb']);
});

test('layoutJustified breaks at soft hyphens and draws a hyphen there only', () => {
    // 'xx aaaa' + '-' = 75
    const layout = layoutJustified('xx aaaa\u00ADbbbb', 80, measure);

    assert.deepEqual(lineTexts(layout), ['xx aaaa-', 'bbbb']);
    assert.equal(layout.lines[0].words[1].width, 50);

    assert.deepEqual(lineTexts(layoutJustified('xx aaaa\u00ADbbbb', 200, measure)), ['xx aaaabbbb']);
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

// width of the text at size 10: 10 per char (spaces too)
const measureName = (text, size) => text.length * size;
const nameOptions = {maxSize: 10, breakScale: 0.8, minSize: 4, minSizeTwoLines: 6};
const fitted = result => ({lines: Array.from(result.lines), size: result.size, fits: result.fits});

test('fitName keeps a name on one line, if it shrinks little', () => {
    assert.deepEqual(fitted(fitName('ANNA MUSTER', [200, 200], measureName, nameOptions)), {lines: ['ANNA MUSTER'], size: 10, fits: true});
    // 110 in 100: 9.09 >= 8
    const slightly = fitName('ANNA MUSTER', [100, 100], measureName, nameOptions);
    assert.deepEqual(Array.from(slightly.lines), ['ANNA MUSTER']);
    near(slightly.size, 100 / 11);
    assert.deepEqual(fitted(fitName('', [100, 100], measureName, nameOptions)), {lines: [], size: 10, fits: true});
});

test('fitName breaks a long name into two balanced lines', () => {
    // one line: 'ANNA-LENA MUELLER VON GRAFFENRIED' (33 chars) -> size 3.03
    const result = fitName('ANNA-LENA MUELLER VON GRAFFENRIED', [200, 200], measureName, nameOptions);

    assert.deepEqual(fitted(result), {lines: ['ANNA-LENA MUELLER', 'VON GRAFFENRIED'], size: 10, fits: true});
});

test('fitName shrinks two lines to the narrower one', () => {
    // the second line beside the bubble is narrower: more words go up
    const result = fitName('AAAA BBBB CCCC DDDD', [140, 70], measureName, nameOptions);

    assert.deepEqual(Array.from(result.lines), ['AAAA BBBB CCCC', 'DDDD']);
    near(result.size, 140 / 14);
});

test('fitName keeps a single word on one line', () => {
    const result = fitName('VONGRAFFENRIEDMUELLER', [100, 100], measureName, nameOptions);

    assert.deepEqual(Array.from(result.lines), ['VONGRAFFENRIEDMUELLER']);
    near(result.size, 100 / 21);
    assert.equal(result.fits, true);
});

test('fitName keeps one line, if two lines are not larger or do not fit', () => {
    // one line: 5.26 (fits), two lines: 'AAAAAAAAAAAAAAAAA' -> 5.88 < 6, doesn't fit
    const result = fitName('AAAAAAAAAAAAAAAAA B', [100, 100], measureName, nameOptions);
    assert.deepEqual(Array.from(result.lines), ['AAAAAAAAAAAAAAAAA B']);
    assert.equal(result.fits, true);

});

test('fitName balances two lines that fit at full size', () => {
    const result = fitName('AAAA BBBBBB CCCCCCCCC DDDDDDDDDD', [300, 300], measureName, {...nameOptions, lineCount: 2});

    assert.deepEqual(Array.from(result.lines), ['AAAA BBBBBB', 'CCCCCCCCC DDDDDDDDDD']);
    assert.equal(result.size, 10);
});

test('fitName can be told the number of lines', () => {
    assert.deepEqual(Array.from(fitName('AAAA BBBB', [50, 50], measureName, {...nameOptions, lineCount: 1}).lines), ['AAAA BBBB']);
    // would fit on one line
    assert.deepEqual(Array.from(fitName('AAAA BBBB', [200, 200], measureName, {...nameOptions, lineCount: 2}).lines), ['AAAA', 'BBBB']);
    // no space: one line
    assert.deepEqual(Array.from(fitName('AAAABBBB', [50, 50], measureName, {...nameOptions, lineCount: 2}).lines), ['AAAABBBB']);
});

test('fitFontScale finds the largest fitting scale', () => {
    assert.deepEqual({...fitFontScale(() => true, {min: 0.75})}, {scale: 1, fits: true});
    assert.deepEqual({...fitFontScale(() => false, {min: 0.75})}, {scale: 0.75, fits: false});

    const {scale, fits} = fitFontScale(s => s <= 0.83, {min: 0.75, precision: 0.001});
    assert.equal(fits, true);
    assert.ok(scale <= 0.83 && scale > 0.828, `scale ${scale}`);
});
