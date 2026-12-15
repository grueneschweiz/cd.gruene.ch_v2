import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const {importFile} = createLoader({real: ['/CampaignConstants']});
const geometry = await importFile('resources/js/service/canvas/misc/CampaignGeometry.js');
const {BubbleShapes} = await importFile('resources/js/service/canvas/campaign/CampaignConstants.js');

const {
    toImage,
    toBanner,
    rotatedEdgeY,
    bannerMetrics,
    bannerExtent,
    bannerLayout,
    bannerLimits,
    bubbleLayout,
    bubbleOverlap,
    bubbleY,
    clampBannerY,
    logoRect,
} = geometry;

const aspects = {de: 0.5596, fr: 0.5882, it: 0.6688};
const formats = {
    square: [1080, 1080],
    instaPost: [1080, 1350],
    instaPortrait: [1080, 1440],
    instaStory: [1080, 1920],
};

const near = (actual, expected, tolerance, message) => assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message || ''} expected ${expected} ± ${tolerance}, got ${actual}`
);

/**
 * Banner at its lowest position with a quote of lineCount lines, a name and
 * the bubble in the given language.
 */
function scene({width, height, bleed = 0, lang = 'de', lineCount = 5, hasSubline = false, scale = 1, withBubble = true, nameLines}) {
    const bubble = withBubble
        ? bubbleLayout({width, height, bleed, shape: BubbleShapes[lang], aspect: aspects[lang]})
        : null;
    const layout = bannerLayout({width, bleed, scale, lineCount, hasName: true, hasSubline, nameLines, bubble});
    const logo = logoRect({logoWidth: width / 4, logoHeight: width / 9, width, bleed});
    const limits = bannerLimits({
        width,
        height,
        bleed,
        banner: {originX: layout.originX, height: layout.height},
        logo,
        bubble,
        overlap: layout.overlap,
    });
    const banner = {originX: layout.originX, originY: clampBannerY(Number.POSITIVE_INFINITY, limits), height: layout.height};

    return {bubble, layout, logo, limits, banner};
}

test('banner frame and image coordinates are inverse', () => {
    const banner = {originX: -40, originY: 700};

    for (const [u, v] of [[0, 0], [500, 120], [1100, 530]]) {
        const {x, y} = toImage(banner, u, v);
        const back = toBanner(banner, x, y);
        near(back.u, u, 1e-9);
        near(back.v, v, 1e-9);
    }
});

test('the edges rise to the right', () => {
    const banner = {originX: -40, originY: 700, height: 500};

    const top = toImage(banner, 800, 0);
    near(rotatedEdgeY(banner, top.x, 'top'), top.y, 1e-9);

    const bottom = toImage(banner, 800, 500);
    near(rotatedEdgeY(banner, bottom.x, 'bottom'), bottom.y, 1e-9);

    assert.ok(rotatedEdgeY(banner, 1000) < rotatedEdgeY(banner, 0));
});

test('the reference banner is about half the width thick', () => {
    const metrics = bannerMetrics({width: 1000, scale: 1, lineCount: 5, hasName: true, hasSubline: false});

    near(metrics.height, 490, 10);
    near(metrics.fontSize, 49.2, 1e-9);
    assert.equal(metrics.quoteBaselines.length, 5);
    assert.equal(metrics.sublineBaseline, null);
});

test('subline and missing parts change the height', () => {
    const base = {width: 1000, scale: 1, lineCount: 3};
    const nameOnly = bannerMetrics({...base, hasName: true, hasSubline: false});
    const withSubline = bannerMetrics({...base, hasName: true, hasSubline: true});
    const quoteOnly = bannerMetrics({...base, hasName: false, hasSubline: false});
    const nothing = bannerMetrics({width: 1000, scale: 1, lineCount: 0, hasName: false, hasSubline: false});

    assert.ok(withSubline.height > nameOnly.height);
    assert.ok(withSubline.sublineBaseline > withSubline.nameBaseline);
    assert.ok(quoteOnly.height < nameOnly.height);
    assert.equal(nothing.height, 0);
});

test('a name on two lines makes the banner taller and moves the subline down', () => {
    const base = {width: 1000, scale: 1, lineCount: 3, hasName: true, hasSubline: true};
    const one = bannerMetrics(base);
    const two = bannerMetrics({...base, nameLines: 2});
    const twoSmaller = bannerMetrics({...base, nameLines: 2, nameLineSize: 30});

    assert.equal(one.nameBaselines.length, 1);
    assert.equal(one.nameBaseline, one.nameBaselines[0]);

    assert.equal(two.nameBaselines.length, 2);
    assert.equal(two.nameBaseline, one.nameBaseline);
    const pitch = 1.15 * 49.2;
    near(two.nameBaselines[1] - two.nameBaselines[0], pitch, 1e-9);
    near(two.sublineBaseline - one.sublineBaseline, pitch, 1e-9);
    near(two.height - one.height, pitch, 1e-9);

    // the pitch follows the size of the name
    near(twoSmaller.nameBaselines[1] - twoSmaller.nameBaselines[0], 1.15 * 30, 1e-9);
    assert.equal(twoSmaller.nameLineSize, 30);

    const none = bannerMetrics({...base, nameLines: 0});
    assert.equal(none.nameBaseline, null);
    assert.deepEqual([...none.nameBaselines], []);
});

test('the banner block covers the canvas after the rotation', () => {
    for (const bleed of [0, 35]) {
        const width = 1080;
        const height = 500;
        const {originX, blockWidth} = bannerExtent({width, bleed, height});
        const banner = {originX, originY: 600};

        assert.ok(toImage(banner, 0, height).x <= 0, 'lower left corner');
        assert.ok(toImage(banner, 0, 0).x <= 0, 'upper left corner');
        assert.ok(toImage(banner, blockWidth, 0).x >= width + 2 * bleed, 'upper right corner');
    }
});

test('the default position matches the reference (4:5)', () => {
    const [width, height] = formats.instaPost;
    const {banner} = scene({width, height});

    // lower left corner of the banner at 91.3% of the image height
    near(rotatedEdgeY(banner, 0, 'bottom') / height, 0.913, 0.01);
});

for (const [format, [width, height]] of Object.entries(formats)) {
    for (const lang of Object.keys(aspects)) {
        for (const bleed of [0, 35]) {
            test(`the bubble stays inside the image (${format}, ${lang}, bleed ${bleed})`, () => {
                const {bubble, layout, limits, banner} = scene({width, height, bleed, lang});
                const y = bubbleY(bubble, banner, layout.overlap);

                assert.ok(limits.fits, 'five lines fit');
                assert.ok(y >= bleed, 'top');
                assert.ok(y + bubble.height <= bleed + height + 1e-9, 'bottom');
                assert.ok(bubble.x >= bleed && bubble.x + bubble.width <= bleed + width, 'horizontally');

                // the tail tip reaches into the banner as specified
                near(rotatedEdgeY(banner, bubble.tipX, 'bottom') - y, layout.overlap, 1e-6);
            });
        }
    }
}

test('the banner stays below the logo', () => {
    const [width, height] = formats.square;
    const {logo, limits, layout} = scene({width, height});
    const banner = {originX: layout.originX, originY: clampBannerY(-1000, limits), height: layout.height};

    assert.ok(rotatedEdgeY(banner, logo.x1, 'top') >= logo.y1);
    assert.ok(rotatedEdgeY(banner, width, 'top') >= 0);
});

test('without bubble the banner may go further down', () => {
    const [width, height] = formats.instaPost;
    const withBubble = scene({width, height}).limits;
    const withoutBubble = scene({width, height, withBubble: false}).limits;

    assert.ok(withoutBubble.bottom > withBubble.bottom);
});

test('the lower limit wins, if the banner is too high', () => {
    assert.equal(clampBannerY(500, {top: 300, bottom: 200}), 200);
    assert.equal(clampBannerY(100, {top: 150, bottom: 200}), 150);
    assert.equal(clampBannerY(170, {top: 150, bottom: 200}), 170);
});

test('a long quote does not fit at full scale on a square, but at a smaller one', () => {
    const [width, height] = formats.square;

    assert.equal(scene({width, height, lineCount: 10}).limits.fits, false);
    assert.equal(scene({width, height, lineCount: 7, scale: 0.75}).limits.fits, true);
});

test('the name gets narrower beside the bubble', () => {
    const [width, height] = formats.instaPost;
    const {layout, bubble, banner} = scene({width, height, hasSubline: true});
    const {layout: noBubble} = scene({width, height, hasSubline: true, withBubble: false});

    assert.equal(noBubble.nameWidth, noBubble.textWidth);
    assert.ok(layout.nameWidth < layout.textWidth);
    assert.ok(layout.nameWidth > 0.4 * width, `name width ${layout.nameWidth}`);

    // the right end of the name stays left of the bubble
    const end = toImage(banner, layout.startU + layout.nameWidth, layout.nameBaseline);
    assert.ok(end.x < bubble.x + bubble.shape.tipX * bubble.width);
});

test('the second name line gets narrower beside the bubble', () => {
    const [width, height] = formats.instaPost;
    const {layout} = scene({width, height, nameLines: 2});

    assert.equal(layout.nameWidths.length, 2);
    assert.equal(layout.nameWidths[0], layout.nameWidth);
    assert.ok(layout.nameWidths[1] <= layout.nameWidths[0]);
    assert.ok(layout.nameWidths[1] < layout.textWidth);
});

test('the tail never reaches the quote', () => {
    const metrics = {quoteClearance: 50, fontSize: 40};

    assert.equal(bubbleOverlap({height: 100}, metrics), 43);
    assert.equal(bubbleOverlap({height: 200}, metrics), 44); // 50 - 0.15 * 40
    assert.equal(bubbleOverlap({height: 200}, {quoteClearance: 2, fontSize: 40}), 0);
});

test('no logo, no logo rectangle', () => {
    assert.equal(logoRect({logoWidth: 0, logoHeight: 0, width: 1080, bleed: 0}), null);
});

test('the lower left corner of the banner stays in the lowest quarter', () => {
    let reached = 0;
    for (const [name, [width, height]] of Object.entries(formats)) {
        for (const lineCount of [1, 3, 6]) {
            const {layout, limits} = scene({width, height, bleed: 35, lineCount});
            const highest = {originX: layout.originX, originY: clampBannerY(Number.NEGATIVE_INFINITY, limits), height: layout.height};
            const corner = rotatedEdgeY(highest, 35, 'bottom');

            assert.ok(corner >= 35 + 0.75 * height - 1e-6, `${name}, ${lineCount} lines: corner at ${corner}`);
            assert.ok(limits.fits, `${name}, ${lineCount} lines: still fits`);
            reached += Math.abs(corner - (35 + 0.75 * height)) < 1e-6 ? 1 : 0;
        }
    }

    // the limit applies, unless the logo pushes a tall banner further down
    assert.ok(reached > 0);
});
